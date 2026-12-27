import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DetectDocumentTextCommand, TextractClient } from '@aws-sdk/client-textract';
import { z } from 'zod';
import { env } from '../config/env.js';
import { MEAL_SLOTS, WEEKDAYS } from '../constants.js';
import { HttpError, badRequest } from '../utils/httpError.js';
import { weekdayOf } from '../utils/dates.js';
import { generateJson, providerName, visionModels } from './ai/index.js';
import { parseMenuLines } from './menuText.js';

const UPLOAD_URL_SECONDS = 300;
// Bedrock accepts images up to 3.75 MB; the app resizes photos well below this.
const MAX_PHOTO_BYTES = 3_500_000;
const IMAGE_TYPES = { 'image/jpeg': 'jpeg', 'image/png': 'png' };
// Errors meaning Textract is not available to this account (the AWS Free plan does not include it).
const TEXTRACT_UNAVAILABLE = new Set(['AccessDeniedException', 'SubscriptionRequiredException', 'UnrecognizedClientException', 'InvalidSignatureException']);

const mealText = z.string().trim().max(300);
const scannedDaySchema = z.object(Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, mealText])));
const scannedMenuSchema = z.object(
  Object.fromEntries(['default', ...WEEKDAYS].map((day) => [day, scannedDaySchema])),
);

const SYSTEM_INSTRUCTION = `You read Indian hostel, PG, tiffin and home menus. Return each meal as a short comma-separated
list of dish names in plain English or common Hindi food words (e.g. "Poha, Chai"), with quantities only when written
(e.g. "2 Roti"). Snacks or evening tea go in "snack". Leave a meal empty when it is not on the menu. Never invent
dishes, prices or notes.

When the photo shows a weekly timetable, read and return a separate menu for every visible weekday. Follow the row and
column alignment carefully, even if the photo is sideways. Never copy one day's food into another day. For a menu with
no weekday labels, put it only under the selected day key. Use "default" only when the menu explicitly applies every
day. Leave every meal blank for days that are not shown.`;

let s3 = null;
let textract = null;
const getS3 = () => (s3 ??= new S3Client({ region: env.AWS_REGION }));
const getTextract = () => (textract ??= new TextractClient({ region: env.AWS_REGION }));

function assertScanEnabled() {
  if (!env.MENU_SCAN_BUCKET) throw new HttpError(503, 'Menu photo scanning works once the app is connected to AWS.');
}

const userPrefix = (userId) => `menu-scans/${userId}/`;

/** A short-lived URL the app uploads the photo to directly, so the image never passes through the API. */
export async function createScanUpload(userId, contentType) {
  assertScanEnabled();
  const extension = IMAGE_TYPES[contentType];
  if (!extension) throw badRequest('Upload a JPEG or PNG photo');
  const key = `${userPrefix(userId)}${randomUUID()}.${extension}`;
  const uploadUrl = await getSignedUrl(getS3(), new PutObjectCommand({ Bucket: env.MENU_SCAN_BUCKET, Key: key, ContentType: contentType }), {
    expiresIn: UPLOAD_URL_SECONDS,
  });
  return { key, uploadUrl, headers: { 'Content-Type': contentType } };
}

async function readPhoto(key) {
  try {
    const object = await getS3().send(new GetObjectCommand({ Bucket: env.MENU_SCAN_BUCKET, Key: key }));
    if (object.ContentLength > MAX_PHOTO_BYTES) throw badRequest('This photo is too large. Please try a smaller one.');
    return { bytes: await object.Body.transformToByteArray(), format: key.endsWith('.png') ? 'png' : 'jpeg' };
  } catch (error) {
    if (error.name === 'NoSuchKey') throw badRequest('The photo did not upload. Please try again.');
    throw error;
  }
}

async function textractLines(key) {
  const result = await getTextract().send(new DetectDocumentTextCommand({ Document: { S3Object: { Bucket: env.MENU_SCAN_BUCKET, Name: key } } }));
  return (result.Blocks ?? []).filter((block) => block.BlockType === 'LINE' && block.Text).map((block) => block.Text);
}

const toDayMenu = (menu = {}) => Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, menu[slot] ?? '']));
const toScannedMenus = (menus) =>
  Object.fromEntries(Object.entries(menus).filter(([, menu]) => menu && MEAL_SLOTS.some((slot) => menu[slot])));

async function menuFromLines(lines, selectedDay) {
  if (!env.AI_ENABLED) return toScannedMenus({ [selectedDay]: parseMenuLines(lines) });
  try {
    const { data } = await generateJson({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt: `Selected day key: ${selectedDay}. Read every distinct day's menu from this OCR text:\n${lines.join('\n')}`,
      schema: scannedMenuSchema,
      temperature: 0.1,
    });
    return toScannedMenus(data);
  } catch (error) {
    console.warn(`AI menu structuring failed, using the line parser: ${error.message}`);
    return toScannedMenus({ [selectedDay]: parseMenuLines(lines) });
  }
}

async function menuFromImage(photo, selectedDay) {
  const { data } = await generateJson({
    models: await visionModels(),
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt: `Selected day key: ${selectedDay}. Read every distinct day's menu from this photo.`,
    images: [{ format: photo.format, source: { bytes: photo.bytes } }],
    schema: scannedMenuSchema,
    temperature: 0.1,
  });
  return toScannedMenus(data);
}

/**
 * Turns an uploaded menu photo into draft menus for her to check before saving. AI reads the full
 * timetable when enabled; Textract lines are used as a fallback. The photo is deleted afterwards.
 */
export async function scanMenuPhoto(userId, key, today, selectedDay) {
  assertScanEnabled();
  const day = selectedDay ?? weekdayOf(today);
  if (!key.startsWith(userPrefix(userId)) || key.includes('..')) throw badRequest('Unknown photo');
  try {
    const photo = await readPhoto(key);
    let lines;
    try {
      lines = await textractLines(key);
    } catch (error) {
      if (!TEXTRACT_UNAVAILABLE.has(error.name)) throw error;
    }

    if (!env.AI_ENABLED && lines && lines.length === 0) {
      throw badRequest('No text found in this photo. Try a clearer, straight-on photo of the menu.');
    }

    let menus;
    let source = 'textract';
    if (env.AI_ENABLED) {
      try {
        menus = await menuFromImage(photo, day);
        source = providerName();
      } catch (error) {
        if (!lines?.length) {
          console.warn(`The AI model could not read the menu photo: ${error.message}`);
          throw new HttpError(502, 'Could not read this photo right now. Please try again.');
        }
        console.warn(`AI could not read the menu photo, using Textract text: ${error.message}`);
      }
    }

    if (!menus && lines?.length) menus = await menuFromLines(lines, day);
    if (!menus && !env.AI_ENABLED) {
      throw new HttpError(503, 'Menu scanning needs Textract or an AI model on this account.');
    }
    if (!Object.keys(menus ?? {}).length) {
      throw badRequest('No menu items found in this photo. Try a clearer, straight-on photo of the menu.');
    }

    return { menu: toDayMenu(menus[day]), menus, source };
  } finally {
    await getS3()
      .send(new DeleteObjectCommand({ Bucket: env.MENU_SCAN_BUCKET, Key: key }))
      .catch((error) => console.warn(`Could not delete menu photo ${key}: ${error.message}`));
  }
}
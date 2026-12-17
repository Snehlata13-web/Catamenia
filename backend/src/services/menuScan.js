import { randomUUID } from 'node:crypto';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DetectDocumentTextCommand, TextractClient } from '@aws-sdk/client-textract';
import { z } from 'zod';
import { env } from '../config/env.js';
import { MEAL_SLOTS } from '../constants.js';
import { HttpError, badRequest } from '../utils/httpError.js';
import { generateJson } from './ai/bedrock.js';
import { parseMenuLines } from './menuText.js';

const UPLOAD_URL_SECONDS = 300;
// Bedrock accepts images up to 3.75 MB; the app resizes photos well below this.
const MAX_PHOTO_BYTES = 3_500_000;
const IMAGE_TYPES = { 'image/jpeg': 'jpeg', 'image/png': 'png' };
// Errors meaning Textract is not available to this account (the AWS Free plan does not include it).
const TEXTRACT_UNAVAILABLE = new Set(['AccessDeniedException', 'SubscriptionRequiredException', 'UnrecognizedClientException', 'InvalidSignatureException']);

const mealText = z.string().trim().max(300);
const scannedMenuSchema = z.object({ breakfast: mealText, lunch: mealText, snack: mealText, dinner: mealText });

const SYSTEM_INSTRUCTION = `You read Indian hostel, PG, tiffin and home menus. Return the dishes for each meal as a short
comma-separated list of dish names in plain English or common Hindi food words (e.g. "Poha, Chai"), with quantities
only when written (e.g. "2 Roti"). Snacks or evening tea go in "snack". If the menu covers several days, use only the
requested weekday. Leave a meal empty when it is not on the menu. Never invent dishes, prices or notes.`;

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

const toDayMenu = (menu) => Object.fromEntries(MEAL_SLOTS.map((slot) => [slot, menu[slot] ?? '']));

async function menuFromLines(lines, weekday) {
  if (!env.AI_ENABLED) return parseMenuLines(lines);
  try {
    const { data } = await generateJson({
      systemInstruction: SYSTEM_INSTRUCTION,
      prompt: `Weekday: ${weekday}. Menu text read from a photo, one line each:\n${lines.join('\n')}`,
      schema: scannedMenuSchema,
      temperature: 0.1,
    });
    return data;
  } catch (error) {
    console.warn(`AI menu structuring failed, using the line parser: ${error.message}`);
    return parseMenuLines(lines);
  }
}

async function menuFromImage(photo, weekday) {
  const { data } = await generateJson({
    models: [env.BEDROCK_VISION_MODEL_ID],
    systemInstruction: SYSTEM_INSTRUCTION,
    prompt: `Weekday: ${weekday}. Read the menu in this photo.`,
    images: [{ format: photo.format, source: { bytes: photo.bytes } }],
    schema: scannedMenuSchema,
    temperature: 0.1,
  });
  return data;
}

/**
 * Turns an uploaded menu photo into a draft menu for her to check before saving. Textract reads the
 * text; where Textract is not available, Bedrock reads the photo itself. The photo is deleted afterwards.
 */
export async function scanMenuPhoto(userId, key, today) {
  assertScanEnabled();
  const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });
  if (!key.startsWith(userPrefix(userId)) || key.includes('..')) throw badRequest('Unknown photo');
  try {
    const photo = await readPhoto(key);
    try {
      const lines = await textractLines(key);
      if (lines.length === 0) throw badRequest('No text found in this photo. Try a clearer, straight-on photo of the menu.');
      return { menu: toDayMenu(await menuFromLines(lines, weekday)), source: 'textract' };
    } catch (error) {
      if (!TEXTRACT_UNAVAILABLE.has(error.name)) throw error;
      if (!env.AI_ENABLED) throw new HttpError(503, 'Menu scanning needs Textract or Bedrock on this AWS account.');
      try {
        return { menu: toDayMenu(await menuFromImage(photo, weekday)), source: 'bedrock' };
      } catch (visionError) {
        console.warn(`Bedrock could not read the menu photo: ${visionError.message}`);
        throw new HttpError(502, 'Could not read this photo right now. Please try again.');
      }
    }
  } finally {
    await getS3()
      .send(new DeleteObjectCommand({ Bucket: env.MENU_SCAN_BUCKET, Key: key }))
      .catch((error) => console.warn(`Could not delete menu photo ${key}: ${error.message}`));
  }
}

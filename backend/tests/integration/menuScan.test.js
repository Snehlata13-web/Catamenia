import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const s3Send = vi.fn();
const textractSend = vi.fn();
const generateJson = vi.fn();
const command = (name) =>
  class {
    constructor(input) {
      this.name = name;
      this.input = input;
    }
  };
vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = s3Send;
  },
  GetObjectCommand: command('GetObject'),
  PutObjectCommand: command('PutObject'),
  DeleteObjectCommand: command('DeleteObject'),
}));
vi.mock('@aws-sdk/s3-request-presigner', () => ({ getSignedUrl: async (_client, cmd) => `https://bucket.example/${cmd.input.Key}?signed` }));
vi.mock('@aws-sdk/client-textract', () => ({
  TextractClient: class {
    send = textractSend;
  },
  DetectDocumentTextCommand: command('DetectDocumentText'),
}));
vi.mock('../../src/services/ai/bedrock.js', () => ({ generateJson, bedrockModels: () => ['m'] }));

const { env } = await import('../../src/config/env.js');
const { signedInUser, startTestApp, stopTestApp } = await import('../helpers.js');

const PHOTO = { ContentLength: 1000, Body: { transformToByteArray: async () => new Uint8Array([1, 2, 3]) } };
const LINES = ['Breakfast: Poha, Chai', 'Lunch: Rajma, Rice', 'Dinner: Roti, Dal'].map((Text) => ({ BlockType: 'LINE', Text }));

let app;
beforeAll(async () => {
  app = await startTestApp();
});
afterAll(stopTestApp);
beforeEach(() => {
  [s3Send, textractSend, generateJson].forEach((mock) => mock.mockReset());
  s3Send.mockImplementation(async (cmd) => (cmd.name === 'GetObject' ? PHOTO : {}));
  env.MENU_SCAN_BUCKET = 'menu-photos';
  env.AI_ENABLED = false;
});

async function uploadedPhoto(priya) {
  const { body } = await priya.post('/api/menu/scan/upload-url', { contentType: 'image/jpeg' }).expect(200);
  return body;
}

describe('menu photo scan', () => {
  it('is off until a bucket is configured', async () => {
    env.MENU_SCAN_BUCKET = undefined;
    const priya = await signedInUser(app);
    const { body } = await priya.post('/api/menu/scan/upload-url', { contentType: 'image/jpeg' }).expect(503);
    expect(body.error.message).toMatch(/connected to AWS/);
  });

  it('gives a presigned upload URL under her own folder, for JPEG or PNG only', async () => {
    const priya = await signedInUser(app);
    const upload = await uploadedPhoto(priya);
    expect(upload.key).toMatch(new RegExp(`^menu-scans/${priya.id}/[0-9a-f-]+\\.jpeg$`));
    expect(upload).toMatchObject({ uploadUrl: expect.stringContaining('signed'), headers: { 'Content-Type': 'image/jpeg' } });
    await priya.post('/api/menu/scan/upload-url', { contentType: 'image/gif' }).expect(400);
  });

  it('reads the photo with Textract into a draft menu and deletes the photo', async () => {
    textractSend.mockResolvedValue({ Blocks: LINES });
    const priya = await signedInUser(app);
    const { key } = await uploadedPhoto(priya);
    const { body } = await priya.post('/api/menu/scan', { key, day: 'mon' }).expect(200);

    const mondayMenu = { breakfast: 'Poha, Chai', lunch: 'Rajma, Rice', snack: '', dinner: 'Roti, Dal' };
    expect(body).toEqual({ source: 'textract', menu: mondayMenu, menus: { mon: mondayMenu } });
    expect(textractSend.mock.calls[0][0].input).toEqual({ Document: { S3Object: { Bucket: 'menu-photos', Name: key } } });
    expect(s3Send.mock.calls.map(([cmd]) => cmd.name)).toContain('DeleteObject');
    expect((await priya.get('/api/menu').expect(200)).body.menu.default).toBeNull();
  });

  it('extracts distinct menus for multiple weekdays from one photo', async () => {
    env.AI_ENABLED = true;
    textractSend.mockResolvedValue({ Blocks: LINES });
    const mondayMenu = { breakfast: 'Aloo Paratha', lunch: 'Dal, Rice', snack: 'Chai', dinner: 'Roti, Sabzi' };
    const tuesdayMenu = { breakfast: 'Poha', lunch: 'Rajma, Rice', snack: 'Fruit', dinner: 'Khichdi' };
    const emptyMenu = { breakfast: '', lunch: '', snack: '', dinner: '' };
    const generatedMenus = {
      default: emptyMenu,
      mon: mondayMenu,
      tue: tuesdayMenu,
      wed: emptyMenu,
      thu: emptyMenu,
      fri: emptyMenu,
      sat: emptyMenu,
      sun: emptyMenu,
    };
    generateJson.mockResolvedValue({ data: generatedMenus });
    const priya = await signedInUser(app);
    const { body } = await priya.post('/api/menu/scan', { key: (await uploadedPhoto(priya)).key, day: 'mon' }).expect(200);

    expect(body).toEqual({ source: 'bedrock', menu: mondayMenu, menus: { mon: mondayMenu, tue: tuesdayMenu } });
    expect(generateJson.mock.calls[0][0].prompt).toContain('every distinct day');
    expect(generateJson.mock.calls[0][0].prompt).toContain('Selected day key: mon');
    expect(generateJson.mock.calls[0][0].systemInstruction).toMatch(/Never copy one day's food into another day/);
    expect(generateJson.mock.calls[0][0].images[0]).toMatchObject({ format: 'jpeg' });
    expect(generateJson.mock.calls[0][0].schema.parse(generatedMenus)).toEqual(generatedMenus);
  });

  it('falls back to Bedrock reading the photo when Textract is not on the account plan', async () => {
    env.AI_ENABLED = true;
    textractSend.mockRejectedValue(Object.assign(new Error('not subscribed'), { name: 'SubscriptionRequiredException' }));
    const mondayMenu = { breakfast: 'Idli', lunch: '', snack: '', dinner: '' };
    const emptyMenu = { breakfast: '', lunch: '', snack: '', dinner: '' };
    generateJson.mockResolvedValue({
      data: {
        default: emptyMenu,
        mon: mondayMenu,
        tue: emptyMenu,
        wed: emptyMenu,
        thu: emptyMenu,
        fri: emptyMenu,
        sat: emptyMenu,
        sun: emptyMenu,
      },
    });
    const priya = await signedInUser(app);
    const { body } = await priya.post('/api/menu/scan', { key: (await uploadedPhoto(priya)).key, day: 'mon' }).expect(200);
    expect(body).toMatchObject({ source: 'bedrock', menu: mondayMenu, menus: { mon: mondayMenu } });
    expect(generateJson.mock.calls[0][0].images[0]).toMatchObject({ format: 'jpeg' });
  });

  it('refuses another user\'s photo, and reports photos without text', async () => {
    const priya = await signedInUser(app);
    const other = await signedInUser(app);
    const { key } = await uploadedPhoto(priya);
    await other.post('/api/menu/scan', { key }).expect(400);

    textractSend.mockResolvedValue({ Blocks: [] });
    const { body } = await priya.post('/api/menu/scan', { key }).expect(400);
    expect(body.error.message).toMatch(/No text found/);
  });
});

import { getOpenAI } from './openai.js';
import { getSetting } from '../db/index.js';

export async function generateAvatar(
  selections: Record<string, string>,
  freeText: string
): Promise<{ prompt: string; imageBuffer: Buffer }> {
  const isBald = selections.hair_style === 'bald head, no hair';

  // Build person description
  const desc: string[] = [];

  if (selections.gender) desc.push(selections.gender);
  if (selections.age) desc.push(selections.age);
  if (selections.build) desc.push(`with a ${selections.build}`);

  if (isBald) {
    desc.push('who is completely bald with a smooth shiny head and no hair whatsoever');
  } else {
    const hairParts: string[] = [];
    if (selections.hair_color) hairParts.push(selections.hair_color);
    if (selections.hair_style) hairParts.push(selections.hair_style);
    if (hairParts.length > 0) desc.push(`with ${hairParts.join(', ')}`);
  }

  if (selections.face_shape) desc.push(`a ${selections.face_shape}`);
  if (selections.facial_hair && selections.facial_hair !== 'clean-shaven, no facial hair') {
    desc.push(`and ${selections.facial_hair}`);
  }
  if (selections.eye_color) desc.push(`${selections.eye_color}`);
  if (selections.glasses && selections.glasses !== 'no glasses') {
    desc.push(`${selections.glasses}`);
  }
  if (selections.clothing) desc.push(`${selections.clothing}`);

  const personDescription = desc.join(', ');
  const extras = freeText.trim() ? ` ${freeText.trim()}.` : '';

  const prompt = `A 3D rendered headshot of a ${personDescription}.${extras} The person is smiling warmly at the camera. Soft studio lighting, solid teal background color. Rendered in a warm, approachable 3D animation style similar to Disney or DreamWorks characters with smooth skin and expressive eyes. The image must contain absolutely nothing else — no color palette, no Farbpalette, no swatches, no color dots, no text, no icons, no shapes, no decorative elements, no borders, no frames, no UI anywhere in the image. Just the person on the plain background, nothing else.`;

  // OpenAI legt Bildmodelle still (gpt-image-1 seit Herbst 2026: "does not exist").
  // Umstellen ueber OPENAI_IMAGE_MODEL in der .env, ohne neuen Build.
  // medium statt high: gemessen 32 s statt 93 s bei kaum sichtbarem Unterschied.
  const model = process.env.OPENAI_IMAGE_MODEL || 'gpt-image-2';
  const response = await getOpenAI().images.generate({
    model,
    prompt,
    size: '1024x1024',
    quality: 'medium',
    n: 1,
  }, { timeout: await getSetting('avatar_timeout', 60) * 1000 });

  const b64 = response.data?.[0]?.b64_json;
  if (!b64) {
    throw new Error(`${model} returned no image data`);
  }
  const imageBuffer = Buffer.from(b64, 'base64');

  return { prompt, imageBuffer };
}

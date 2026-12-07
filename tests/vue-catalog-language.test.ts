import { describe, expect, it } from 'vitest';
import { antiqueItems, createAntiqueItems, createLocalizedAntiqueItems } from '../examples/vue-demo/src/data/antique-items';
import { englishItems } from '../examples/vue-demo/src/data/antique-items.en';

describe('Vue antique catalogue translations', () => {
  it('covers every item and photograph without changing canonical data', () => {
    const original = JSON.stringify(antiqueItems);
    const italian = createLocalizedAntiqueItems('it');
    const english = createLocalizedAntiqueItems('en');
    expect(italian).toHaveLength(15);
    expect(new Set(italian.map(item => item.id)).size).toBe(15);
    expect(Object.keys(englishItems).map(Number).sort((a, b) => a - b)).toEqual(italian.map(item => item.id).sort((a, b) => a - b));
    for (const [index, item] of italian.entries()) {
      const translated = english[index];
      expect([translated.id, translated.code, translated.price, translated.approximateYear, translated.available]).toEqual([item.id, item.code, item.price, item.approximateYear, item.available]);
      expect(translated.materials).toHaveLength(item.materials.length);
      for (const value of [translated.name, translated.category, translated.period, translated.condition, translated.notes, ...translated.materials]) expect(value.trim()).not.toBe('');
      expect(translated.images).toHaveLength(item.images.length);
      for (const [imageIndex, image] of item.images.entries()) {
        const translatedImage = translated.images[imageIndex];
        expect([translatedImage.src, translatedImage.thumbnail]).toEqual([image.src, image.thumbnail]);
        expect(translatedImage.alt?.trim()).toBeTruthy();
        expect(translatedImage.caption?.trim()).toBeTruthy();
      }
    }
    expect(italian.find(item => item.id === 26)?.images).toHaveLength(3);
    expect(JSON.stringify(antiqueItems)).toBe(original);
    const copy = createAntiqueItems();
    copy[0].materials[0] = 'changed';
    copy[0].images[0].alt = 'changed';
    expect(JSON.stringify(antiqueItems)).toBe(original);
  });
});

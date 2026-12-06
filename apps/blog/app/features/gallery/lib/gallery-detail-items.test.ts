import { describe, expect, it } from 'vitest';

import type { GalleryDetail, Photo } from '@blog/server/gallery/schemas';

import { buildGalleryDetailItems } from './gallery-detail-items';

function createPhoto(id: number, overrides: Partial<Photo> = {}): Photo {
  return {
    id,
    name: `photo-${id}`,
    url: `https://example.com/photo-${id}.jpg`,
    signedUrl: `https://example.com/signed-photo-${id}.jpg`,
    signedThumbnailUrl: `https://example.com/signed-thumb-photo-${id}.jpg`,
    thumbnailUrl: `https://example.com/thumb-photo-${id}.jpg`,
    ...overrides,
  };
}

function createGallery(overrides: Partial<GalleryDetail> = {}): GalleryDetail {
  return {
    id: 1,
    name: 'gallery-name',
    description: 'gallery-description',
    cover: createPhoto(10),
    photos: [createPhoto(10), createPhoto(11), createPhoto(12)],
    ...overrides,
  };
}

describe('buildGalleryDetailItems', () => {
  it('builds the cover as the first item', () => {
    const gallery = createGallery();
    const cover = gallery.cover!;

    const items = buildGalleryDetailItems(gallery);

    expect(items[0]).toEqual({
      id: 'cover',
      url: cover.signedUrl,
      thumbnailUrl: cover.signedThumbnailUrl,
      name: gallery.name,
      description: gallery.description,
      isCover: true,
      original: cover,
    });
    expect(items[0]!.original).toBe(cover);
  });

  it('skips the photo that duplicates the cover id', () => {
    const gallery = createGallery({
      cover: createPhoto(10),
      photos: [createPhoto(10), createPhoto(11), createPhoto(12)],
    });

    const items = buildGalleryDetailItems(gallery);
    const ids = items.map((item) => item.id);

    expect(ids).toEqual(['cover', '11', '12']);
    expect(ids.filter((id) => id === 'cover')).toHaveLength(1);
  });

  it('returns only photo items when there is no cover, preserving order', () => {
    const photos = [createPhoto(21), createPhoto(22), createPhoto(23)];
    const gallery = createGallery({ cover: null, photos });

    const items = buildGalleryDetailItems(gallery);

    expect(items.map((item) => item.id)).toEqual(['21', '22', '23']);
    expect(items.map((item) => item.original)).toEqual(photos);
  });

  it('returns exactly one cover item when photos are empty', () => {
    const gallery = createGallery({ photos: [] });

    const items = buildGalleryDetailItems(gallery);

    expect(items).toHaveLength(1);
    expect(items[0]!.id).toBe('cover');
    expect(items[0]!.isCover).toBe(true);
  });

  it('returns an empty array when there is no cover and no photos', () => {
    const gallery = createGallery({ cover: null, photos: [] });

    expect(buildGalleryDetailItems(gallery)).toEqual([]);
  });

  it('marks non-cover items with isCover false and empty description', () => {
    const photos = [createPhoto(11), createPhoto(12)];
    const gallery = createGallery({ cover: createPhoto(10), photos });

    const items = buildGalleryDetailItems(gallery);
    const photoItems = items.filter((item) => !item.isCover);

    expect(photoItems).toHaveLength(photos.length);
    photoItems.forEach((item, index) => {
      expect(item.isCover).toBe(false);
      expect(item.description).toBe('');
      expect(item.original).toBe(photos[index]);
    });
    expect(photoItems.map((item) => item.url)).toEqual(
      photos.map((photo) => photo.signedUrl),
    );
    expect(photoItems.map((item) => item.thumbnailUrl)).toEqual(
      photos.map((photo) => photo.signedThumbnailUrl),
    );
  });

  it('gives every item a string id', () => {
    const gallery = createGallery();

    const items = buildGalleryDetailItems(gallery);

    expect(items.every((item) => typeof item.id === 'string')).toBe(true);
    expect(items[0]!.id).toBe('cover');
    expect(
      items.slice(1).every((item) => item.id === String(item.original.id)),
    ).toBe(true);
  });
});

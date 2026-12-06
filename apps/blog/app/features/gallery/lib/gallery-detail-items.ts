import type { GalleryDetail, Photo } from '@blog/server/gallery/schemas';

export interface GalleryDetailItem {
  id: string;
  url: string;
  thumbnailUrl: string;
  name: string;
  description: string;
  isCover: boolean;
  original: Photo;
}

export function buildGalleryDetailItems(
  gallery: GalleryDetail,
): GalleryDetailItem[] {
  const items: GalleryDetailItem[] = [];

  if (gallery.cover) {
    items.push({
      id: 'cover',
      url: gallery.cover.signedUrl,
      thumbnailUrl: gallery.cover.signedThumbnailUrl,
      name: gallery.name,
      description: gallery.description,
      isCover: true,
      original: gallery.cover,
    });
  }

  for (const photo of gallery.photos) {
    if (gallery.cover && photo.id === gallery.cover.id) {
      continue;
    }
    items.push({
      id: String(photo.id),
      url: photo.signedUrl,
      thumbnailUrl: photo.signedThumbnailUrl,
      name: photo.name,
      description: '',
      isCover: false,
      original: photo,
    });
  }

  return items;
}

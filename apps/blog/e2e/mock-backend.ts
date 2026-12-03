import { createServer, type ServerResponse } from 'node:http';

import { MOCK_BACKEND_PORT as port, mockObjectUrl } from './e2e-ports';

function sendJson(response: ServerResponse, data: unknown, status = 200) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(
    JSON.stringify({
      code: '0000',
      message: 'success',
      data,
    }),
  );
}

function sendError(
  response: ServerResponse,
  code: string,
  message: string,
  status = 404,
) {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify({ code, message }));
}

const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

interface Photo {
  id: number;
  name: string;
  url: string;
  thumbnailUrl: string;
  signedUrl: string;
  signedThumbnailUrl: string;
  albumId: number | null;
  createdAt: string;
  updatedAt: string;
}

interface PhotoFeedItem {
  id: number;
  name: string;
  url: string;
  thumbnailUrl: string;
  signedUrl: string;
  signedThumbnailUrl: string;
  albumId: number;
  albumName: string;
  createdAt: string;
}

interface Gallery {
  id: number;
  name: string;
  description: string;
  cover: Photo | null;
  createdAt: string;
  updatedAt: string;
}

interface GalleryDetail extends Gallery {
  photos: Photo[];
}

interface Article {
  id: number;
  title: string;
  excerpt: string;
  content: string;
  createByUserId: number;
  createdAt: string;
  updatedAt: string;
  publishAt: string;
  articleAndArticleTags: unknown[];
}

interface UserInfo {
  name: string;
  occupation: string;
  abstract: string;
  aboutMe: string;
  avatar: string;
  signedAvatar: string;
  contact: { email: string; github: string };
}

function makePhoto(
  id: number,
  name: string,
  url: string,
  thumbnailUrl: string,
  albumId: number,
): Photo {
  return {
    id,
    name,
    url,
    thumbnailUrl,
    signedUrl: mockObjectUrl(url),
    signedThumbnailUrl: mockObjectUrl(thumbnailUrl),
    albumId,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  };
}

function toFeedItem(photo: Photo, albumName: string): PhotoFeedItem {
  return {
    id: photo.id,
    name: photo.name,
    url: photo.url,
    thumbnailUrl: photo.thumbnailUrl,
    signedUrl: photo.signedUrl,
    signedThumbnailUrl: photo.signedThumbnailUrl,
    albumId: photo.albumId ?? 1,
    albumName,
    createdAt: photo.createdAt,
  };
}

function getDefaultState() {
  const photos: Photo[] = [
    makePhoto(1, '海岸', 'photos/1.jpg', 'photos/thumb_1.jpg', 1),
    makePhoto(2, '山峰', 'photos/2.jpg', 'photos/thumb_2.jpg', 1),
    makePhoto(3, '城市', 'photos/3.jpg', 'photos/3.jpg', 1),
  ];

  const galleries: Gallery[] = [
    {
      id: 1,
      name: '旅行',
      description: '路上的风景',
      cover: photos[0] ?? null,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
    },
  ];

  const galleryDetails: GalleryDetail[] = galleries.map((gallery) => ({
    ...gallery,
    photos: gallery.id === 1 ? photos : [],
  }));

  const userInfo: UserInfo = {
    name: 'ZCAT',
    occupation: 'Developer',
    abstract: '记录技术与生活',
    aboutMe: '一个普通的开发者',
    avatar: 'avatar/me.png',
    signedAvatar: mockObjectUrl('avatar/me.png'),
    contact: { email: 'admin@zcat.example', github: 'zcat' },
  };

  const articles: Article[] = [
    {
      id: 1,
      title: '第一篇文章',
      excerpt: '这是第一篇文章的摘要。',
      content: '这是第一篇文章的内容。',
      createByUserId: 1,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
      publishAt: '2025-01-01T00:00:00.000Z',
      articleAndArticleTags: [],
    },
  ];

  return { photos, galleries, galleryDetails, userInfo, articles };
}

let state = getDefaultState();

function resetState() {
  state = getDefaultState();
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host}`);
  const { pathname } = url;

  if (pathname === '/api/health') {
    sendJson(response, { ok: true });
    return;
  }

  if (pathname === '/api/test/reset' && request.method === 'POST') {
    resetState();
    sendJson(response, { ok: true });
    return;
  }

  if (pathname === '/api/blog/user-info' && request.method === 'GET') {
    sendJson(response, state.userInfo);
    return;
  }

  if (pathname === '/api/blog/photo/list' && request.method === 'GET') {
    const page = Number(url.searchParams.get('page') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 12);
    const data = state.photos.map((photo) => toFeedItem(photo, '旅行'));
    sendJson(response, {
      data,
      total: data.length,
      totalPages: 1,
      page,
      pageSize,
    });
    return;
  }

  if (pathname === '/api/blog/article/list' && request.method === 'GET') {
    const page = Number(url.searchParams.get('page') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 10);
    sendJson(response, {
      data: state.articles,
      total: state.articles.length,
      totalPages: 1,
      page,
      pageSize,
    });
    return;
  }

  if (pathname.startsWith('/api/blog/article/') && request.method === 'GET') {
    const id = Number(pathname.split('/').pop());
    const article = state.articles.find((item) => item.id === id);
    if (!article) {
      sendError(response, 'ERR0007', 'Article not found');
      return;
    }
    sendJson(response, article);
    return;
  }

  if (pathname === '/api/blog/gallery' && request.method === 'GET') {
    const page = Number(url.searchParams.get('page') ?? 1);
    const pageSize = Number(url.searchParams.get('pageSize') ?? 8);
    sendJson(response, {
      data: state.galleries,
      total: state.galleries.length,
      totalPages: 1,
      page,
      pageSize,
    });
    return;
  }

  if (pathname.startsWith('/api/blog/gallery/') && request.method === 'GET') {
    const id = Number(pathname.split('/').pop());
    const gallery = state.galleryDetails.find((item) => item.id === id);
    if (!gallery) {
      sendError(response, 'ERR0007', 'Gallery not found');
      return;
    }
    sendJson(response, gallery);
    return;
  }

  if (pathname === '/api/blog/visitor') {
    sendJson(response, { visitorId: 'blog-e2e-visitor' });
    return;
  }

  if (!pathname.startsWith('/api/') && request.method === 'GET') {
    response.writeHead(200, {
      'Content-Type': 'image/png',
      'Content-Length': String(PNG_BYTES.length),
      'Access-Control-Allow-Origin': '*',
    });
    response.end(PNG_BYTES);
    return;
  }

  sendError(
    response,
    'ERR0007',
    `Unhandled mock backend route: ${request.method} ${pathname}`,
    404,
  );
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Mock backend listening on http://127.0.0.1:${port}`);
});

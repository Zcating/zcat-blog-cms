import {
  Card,
  IconPhoto,
  StaggerReveal,
  ZImagePreload,
  ZPagination,
  ZView,
  ZWaterfall,
} from '@zcat/ui';
import { getRouteApi, useNavigate } from '@tanstack/react-router';

import { PaginatedListEmpty, usePageNavigation } from '@blog/common';

import type { Gallery } from '@blog/server/gallery/schemas';

const routeApi = getRouteApi('/_blog/gallery');

export function GalleryPage() {
  const navigate = useNavigate();
  const { pagination, page } = routeApi.useLoaderData();
  const goToPage = usePageNavigation('/gallery');
  const isEmpty = pagination.data.length === 0;

  const handleClick = (value: Gallery) => {
    navigate({ to: '/gallery/$id', params: { id: String(value.id) } });
  };

  return (
    <ZView className="flex flex-row items-center justify-center">
      <ZView className="w-full flex flex-col items-center gap-20 px-4 md:px-10 lg:px-20">
        <StaggerReveal selector="[data-gallery-title='true']" direction="top">
          <ZView className="text-2xl font-bold" data-gallery-title="true">
            一些我拍的照片
          </ZView>
        </StaggerReveal>
        {isEmpty ? (
          <PaginatedListEmpty
            icon={<IconPhoto className="size-12" />}
            title="还没有相册"
            description="这里还没有可展示的相册，稍后再来看看吧。"
          />
        ) : (
          <>
            <StaggerReveal
              className="w-full h-full flex flex-col items-center gap-10"
              selector="[data-gallery-item='true']"
              direction="bottom"
              dependencies={[pagination.data]}
            >
              <ZWaterfall
                data-gallery-item="true"
                columnCountConfig={{ sm: 2, lg: 3 }}
                columnCount={4}
                data={pagination.data}
                renderItem={(gallery) => (
                  <PhotoItem value={gallery} onClick={handleClick} />
                )}
              />
            </StaggerReveal>
            <ZPagination
              page={page}
              totalPages={pagination.totalPages}
              onPageChange={goToPage}
            />
          </>
        )}
      </ZView>
    </ZView>
  );
}

interface PhotoItemProps {
  value: Gallery;
  onClick: (value: Gallery) => void;
}

function PhotoItem({ value, onClick }: PhotoItemProps) {
  const url = value.cover?.signedThumbnailUrl;
  const click = () => onClick(value);
  return (
    <ZView className="flex-1 flex flex-col items-center gap-4">
      <Card
        className="group relative cursor-pointer p-0! overflow-hidden w-full"
        onClick={click}
      >
        <ZImagePreload src={url} />
        <ZView className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <ZView className="text-3xl font-bold text-white translate-y-10 transition-transform duration-300 group-hover:translate-y-0 text-center px-4">
            {value.name}
          </ZView>
        </ZView>
      </Card>
    </ZView>
  );
}

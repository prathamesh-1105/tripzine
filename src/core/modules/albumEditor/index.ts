import { AlbumProject, SpreadLayoutType, DestinationTheme } from '../../types';
import { createPageFromBlueprint } from '../collageLayoutEngine';

/**
 * Album Editor Reducer Actions / Mutations
 */
export function updateAlbumTitle(project: AlbumProject, newTitle: string): AlbumProject {
  return {
    ...project,
    title: newTitle.trim(),
    cover: {
      ...project.cover,
      title: newTitle.trim(),
    },
    updatedAt: new Date().toISOString(),
  };
}

export function updateAlbumTheme(
  project: AlbumProject,
  newTheme: DestinationTheme
): AlbumProject {
  return {
    ...project,
    themeId: newTheme.id,
    theme: newTheme,
    updatedAt: new Date().toISOString(),
  };
}

export function updatePageLayout(
  project: AlbumProject,
  spreadIndex: number,
  side: 'left' | 'right',
  layoutType: SpreadLayoutType
): AlbumProject {
  const updatedSpreads = project.spreads.map((spread) => {
    if (spread.spreadIndex !== spreadIndex) return spread;

    const targetPage = side === 'left' ? spread.leftPage : spread.rightPage;
    const newPage = createPageFromBlueprint(
      targetPage.pageNumber,
      targetPage.isLeftSpread,
      layoutType,
      project.destination
    );

    return {
      ...spread,
      [side === 'left' ? 'leftPage' : 'rightPage']: newPage,
    };
  });

  return {
    ...project,
    spreads: updatedSpreads,
    updatedAt: new Date().toISOString(),
  };
}

export function assignPhotoToSlot(
  project: AlbumProject,
  pageNumber: number,
  slotId: string,
  photoId: string
): AlbumProject {
  const updatedSpreads = project.spreads.map((spread) => {
    const updatePage = (page: typeof spread.leftPage) => {
      if (page.pageNumber !== pageNumber) return page;
      return {
        ...page,
        slots: page.slots.map((s) => (s.slotId === slotId ? { ...s, assignedPhotoId: photoId } : s)),
      };
    };

    return {
      ...spread,
      leftPage: updatePage(spread.leftPage),
      rightPage: updatePage(spread.rightPage),
    };
  });

  return {
    ...project,
    spreads: updatedSpreads,
    updatedAt: new Date().toISOString(),
  };
}

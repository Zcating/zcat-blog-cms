export async function reportVisit(
  pagePath: string,
  pageTitle: string,
): Promise<void> {
  try {
    const { StatisticsApi } = await import('./statistics-api');
    await StatisticsApi.uploadVisitRecord(pagePath, pageTitle);
  } catch (error) {
    console.warn('Failed to report visit:', error);
  }
}

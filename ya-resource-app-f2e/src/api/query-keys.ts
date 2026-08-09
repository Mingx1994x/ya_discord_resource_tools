const queryKeys = {
  me: ['auth', 'me'] as const,
  gifs: (category?: string) => ['gifs', 'list', { category }] as const,
  gif: (id: string) => ['gifs', 'detail', id] as const,
  categories: ['categories'] as const,
}

export { queryKeys }

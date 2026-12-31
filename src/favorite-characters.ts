export type FavoriteCharacter = { favoriteCharacter: string; favoriteCastId?: string };
type Review = Partial<FavoriteCharacter> & { favoriteCharacters?: FavoriteCharacter[] };

// A lista tem prioridade para não duplicar a primeira escolha de avaliações antigas.
export function favorites(review?: Review): FavoriteCharacter[] {
  if (review?.favoriteCharacters) return review.favoriteCharacters;
  return review?.favoriteCharacter
    ? [{ favoriteCharacter: review.favoriteCharacter, favoriteCastId: review.favoriteCastId }]
    : [];
}

export function formFavorites(data: FormData): FavoriteCharacter[] {
  // Cada cartão envia o nome e a referência na mesma posição, inclusive quando o ID legado está vazio.
  const ids = data.getAll('favoriteCastId');
  return data.getAll('favoriteCharacter').map((name, index) => ({
    favoriteCharacter: String(name),
    favoriteCastId: String(ids[index] ?? ''),
  }));
}

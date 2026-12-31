import type { FavoriteCharacter } from './favorite-characters';
import PageLoading from './PageLoading';
import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from '@/components/ui/carousel';
import { t } from './i18n';
export type CastTarget =
  | { itemId: string; catalogId?: never; season?: number; episode?: number }
  | { catalogId: string; itemId?: never; season?: never; episode?: never };
type Character = {
  id: string;
  actor: string;
  character: string;
  photo: string;
};
function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export default function CastPicker({
  target,
  initial = [],
  readOnly = false,
}: {
  target?: CastTarget;
  initial?: FavoriteCharacter[];
  readOnly?: boolean;
}) {
  const [choices, setChoices] = useState(initial);
  const selected = readOnly ? initial : choices;
  function remove(choice: FavoriteCharacter) {
    setChoices(current => current.filter(entry => entry !== choice));
  }
  const [cast, setCast] = useState<Character[]>([]);
  const [search, setSearch] = useState('');
  const searchInput = useRef<HTMLInputElement>(null);
  function clearSearch() {
    setSearch('');
    searchInput.current?.focus({ preventScroll: true });
  }
  const term = searchKey(search);
  const byId = new Map(selected.map(choice => [choice.favoriteCastId, choice]));
  const byName = new Map(
    selected.filter(choice => !choice.favoriteCastId).map(choice => [choice.favoriteCharacter, choice]),
  );
  // Para votos antigos sem ID, a busca não deve tornar um nome repetido aparentemente único.
  const nameCounts = new Map<string, number>();
  if (byName.size) {
    for (const { character } of cast) {
      nameCounts.set(character, (nameCounts.get(character) ?? 0) + 1);
    }
  }
  const visibleCast = cast
    .filter(person => !term || searchKey(person.character).includes(term) || searchKey(person.actor).includes(term))
    .map(person => ({
      person,
      favorite: byId.get(person.id) ??
        (nameCounts.get(person.character) === 1 ? byName.get(person.character) : undefined),
    }))
    // A ordenação estável preserva a ordem do catálogo dentro de cada grupo e não altera os votos.
    .sort((a, b) => Number(Boolean(b.favorite)) - Number(Boolean(a.favorite)));
  const [busy, setBusy] = useState(Boolean(target));
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const itemId = target?.itemId,
    catalogId = target?.catalogId,
    season = target?.season,
    episode = target?.episode;
  useEffect(() => {
    if (!itemId && !catalogId) return;
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (season !== undefined && episode !== undefined) {
      query.set('season', String(season));
      query.set('episode', String(episode));
    }
    // Na prévia, o elenco vem da referência pública, sem criar um acompanhamento provisório.
    if (!itemId && catalogId) query.set('catalogId', catalogId);
    const path = itemId
      ? `/api/library/${encodeURIComponent(itemId)}/cast`
      : '/api/catalog/cast';
    void fetch(`${path}?${query}`, {
      credentials: 'same-origin',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const result = (await response.json()) as { cast: Character[] };
        if (!Array.isArray(result.cast)) throw Error();
        if (!controller.signal.aborted) setCast(result.cast);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [itemId, catalogId, season, episode, retry]);
  return (
    <fieldset className="cast-picker">
      <legend>
        {t(readOnly ? 'Elenco' : 'Personagens favoritos')}
      </legend>
      {!readOnly && selected.map(choice => (
        <span hidden key={choice.favoriteCastId || choice.favoriteCharacter}>
          <input type="hidden" name="favoriteCharacter" value={choice.favoriteCharacter} />
          <input type="hidden" name="favoriteCastId" value={choice.favoriteCastId || ''} />
        </span>
      ))}
      {busy && <PageLoading compact label={t('Carregando elenco…')} />}
      {error && (
        <p role="alert">
          {t('Não foi possível carregar o elenco.')}{' '}
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setBusy(true);
              setError(false);
              setRetry((value) => value + 1);
            }}
          >
            {t('Tentar novamente')}
          </Button>
        </p>
      )}
      {!busy && !error && !cast.length && (
        <p>
          {t(
            'O catálogo ainda não disponibiliza personagens para este título.',
          )}
        </p>
      )}
      {!!cast.length && (
        <div className="cast-search">
          <Search size={16} aria-hidden="true" />
          <Input
            ref={searchInput}
            type="search"
            autoComplete="off"
            placeholder={t('Buscar personagem ou ator')}
            aria-label={t('Buscar personagem ou ator')}
            value={search}
            onChange={event => setSearch(event.target.value)}
            onKeyDown={event => {
              // A busca é instantânea. Enter não deve confirmar a avaliação.
              if (event.key === 'Enter') event.preventDefault();
            }}
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t('Limpar busca')}
              onClick={clearSearch}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
      {!!cast.length && !visibleCast.length && (
        <p role="status" className="cast-search-empty">
          {t('Nenhum personagem ou ator encontrado.')}
        </p>
      )}
      {!!visibleCast.length && (
        <Carousel
          key={term}
          className="cast-carousel"
          opts={{ align: 'start', slidesToScroll: 'auto', loop: false }}
          aria-label={t('Elenco')}
          aria-roledescription={t('Carrossel')}
        >
          <CarouselContent>
            {visibleCast.map(({ person, favorite }) => {
              const isFavorite = Boolean(favorite);
              const content = (
                <>
                  {person.photo ? (
                    <img
                      src={person.photo}
                      alt=""
                      loading="lazy"
                      draggable={false}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="cast-photo-placeholder" aria-hidden="true">
                      {person.actor.charAt(0)}
                    </span>
                  )}
                  <strong>{person.character}</strong>
                  <small>{person.actor}</small>
                  {readOnly && isFavorite && (
                    <span className="cast-favorite-label">
                      ★ {t('Personagem favorito')}
                    </span>
                  )}
                </>
              );
              return (
                <CarouselItem
                  key={person.id}
                  className="cast-carousel-slide"
                  aria-roledescription={t('Personagem')}
                  aria-label={`${person.character} · ${person.actor}`}
                >
                  {readOnly ? (
                    <div
                      className={`cast-card${isFavorite ? ' cast-card-favorite' : ''}`}
                    >
                      {content}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="cast-card"
                      aria-pressed={isFavorite}
                      onClick={() => {
                        if (favorite) return remove(favorite);
                        setChoices(current => [...current, {
                          favoriteCharacter: person.character,
                          favoriteCastId: person.id,
                        }]);
                        // Só devolve o foco à busca quando a escolha veio de uma pesquisa.
                        if (search) clearSearch();
                      }}
                    >
                      {content}
                    </button>
                  )}
                </CarouselItem>
              );
            })}
          </CarouselContent>
          <div className="cast-carousel-controls">
            <CarouselPrevious
              type="button"
              className="cast-carousel-arrow"
              aria-label={t('Elenco anterior')}
            />
            <CarouselNext
              type="button"
              className="cast-carousel-arrow"
              aria-label={t('Próximo elenco')}
            />
          </div>
        </Carousel>
      )}
      {!readOnly && selected.length > 0 && (
        <div className="cast-selections" role="group" aria-label={t('Personagens favoritos')}>
          {selected.map(choice => (
            <Button
              key={choice.favoriteCastId || choice.favoriteCharacter}
              type="button"
              variant="outline"
              aria-label={t('Remover {0} dos favoritos', choice.favoriteCharacter)}
              onClick={() => remove(choice)}
            >
              {choice.favoriteCharacter} <span aria-hidden="true">×</span>
            </Button>
          ))}
          {selected.length > 1 && (
            <Button type="button" variant="link" onClick={() => setChoices([])}>
              {t('Limpar votos')}
            </Button>
          )}
        </div>
      )}
    </fieldset>
  );
}

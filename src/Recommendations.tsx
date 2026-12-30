import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Sparkles, Dices, Users, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { genreLabel, t } from './i18n';
import { categories, type LibraryItem } from './library';
import type { CatalogTitle } from './CatalogSearch';
import { useStreamingDirectory } from './StreamingFilters';
import ExploreTitleDetails from './ExploreTitleDetails';
import QuickActions, { findOwned } from './QuickActions';
import AddToListAction from './AddToListAction';
import { pickOrder } from './pick-order';
import './recommendations.css';

type Category = 'movie' | 'series' | 'game';
type Friend = { id: string; name: string };
type Choice = { title: CatalogTitle; matches: string[] };
type Mode = 'solo' | 'group';
type Props = {
  category?: Category;
  friend?: Friend;
  items: LibraryItem[];
  changed: (item: LibraryItem) => void;
  edit: (item: LibraryItem) => void;
  onExpired: () => void;
};

export default function Recommendations(props: Props) {
  const [mode, setMode] = useState<Mode>();
  return (
    <div className="pick-panel">
      <div className="pick-actions">
        {!props.friend && (
          <Button
            variant={mode === 'solo' ? 'default' : 'outline'}
            aria-expanded={mode === 'solo'}
            onClick={() => setMode(mode === 'solo' ? undefined : 'solo')}
          >
            <Sparkles aria-hidden="true" />
            {t('Para você')}
          </Button>
        )}
        <Button
          variant={mode === 'group' ? 'default' : 'outline'}
          aria-expanded={mode === 'group'}
          onClick={() => setMode(mode === 'group' ? undefined : 'group')}
        >
          <Users aria-hidden="true" />
          {t('Escolher juntos')}
        </Button>
      </div>
      {mode && <Chooser key={mode} mode={mode} {...props} />}
    </div>
  );
}

function Chooser({
  mode,
  category,
  friend,
  items,
  changed,
  edit,
  onExpired,
}: Props & { mode: Mode }) {
  const group = mode === 'group';
  const [kind, setKind] = useState<Category>(category || 'movie');
  const [friends, setFriends] = useState<Friend[]>();
  const [selected, setSelected] = useState<string[]>(friend ? [friend.id] : []);
  const [genres, setGenres] = useState<{ id: number; name: string }[]>([]);
  const [genre, setGenre] = useState('');
  const [service, setService] = useState('');
  const [minutes, setMinutes] = useState('');
  const [unseen, setUnseen] = useState(true);
  const [choices, setChoices] = useState<Choice[]>();
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<CatalogTitle>();
  const pending = useRef<AbortController | null>(null);
  const directory = useStreamingDirectory(
    kind !== 'game',
    kind,
    'BR',
    onExpired,
  );
  const expired = useEffectEvent(onExpired);
  useEffect(() => {
    const controller = new AbortController();
    if (group)
      void fetch('/api/social/recommendations/friends', {
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(15000),
        ]),
      })
        .then(async (response) => {
          if (response.status === 401) return expired();
          if (!response.ok) throw Error();
          const list: Friend[] = await response.json();
          if (!controller.signal.aborted) setFriends(list);
        })
        .catch(() => {
          if (!controller.signal.aborted)
            setError(
              t('Não foi possível carregar os amigos. Feche e abra novamente.'),
            );
        });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, [group]);
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/catalog/genres?kind=' + kind, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    })
      .then(async (response) => {
        if (response.status === 401) return expired();
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!controller.signal.aborted) setGenres(data.genres);
      })
      .catch(() => {
        if (!controller.signal.aborted) setGenres([]);
      });
    return () => controller.abort();
  }, [kind]);
  const blocked =
    group &&
    (!friends ||
      !selected.length ||
      selected.some((id) => !friends.some((f) => f.id === id)));
  async function choose(surprise: boolean) {
    if (busy || blocked) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setChoices(undefined);
    setIndex(0);
    try {
      const response = await fetch('/api/social/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(45000),
        ]),
        body: JSON.stringify({
          kind,
          friends: selected,
          unseen,
          genre: Number(genre) || undefined,
          maxMinutes: Number(minutes) || undefined,
          [kind === 'game' ? 'platform' : 'provider']:
            Number(service) || undefined,
        }),
      });
      if (response.status === 401) return onExpired();
      if (response.status === 403) {
        setError(
          t('A permissão de comparação mudou. Reabra a seleção de amigos.'),
        );
        return;
      }
      if (!response.ok) throw Error();
      const data: { results: Choice[] } = await response.json();
      setChoices(pickOrder(data.results, surprise));
    } catch {
      if (!controller.signal.aborted)
        setError(t('Não foi possível buscar recomendações. Tente novamente.'));
    } finally {
      setBusy(false);
    }
  }
  const choice = choices?.[index];
  const owned = choice && findOwned(items, choice.title);
  return (
    <section className="pick-body">
      <p>
        {t(
          group
            ? 'Combinamos os gêneros das conclusões, notas e favoritos do grupo. As notas individuais ficam privadas.'
            : 'Usamos suas conclusões, notas e favoritos. Sem afinidade suficiente, seguimos a ordem do catálogo.',
        )}
      </p>
      {/* Os filtros ficam bloqueados durante a consulta para não atribuir uma resposta a outra seleção. */}
      <fieldset
        disabled={busy}
        onChange={() => {
          setChoices(undefined);
          if (!group || friends) setError('');
        }}
      >
        {group &&
          (!friends ? (
            !error && <output>{t('Carregando…')}</output>
          ) : !friends.length ||
            (friend && !friends.some((f) => f.id === friend.id)) ? (
            <p>
              {t(
                'Para escolher juntos, confirmem a amizade, deixem os perfis visíveis entre vocês e ativem a comparação em Compartilhamento e favoritos.',
              )}
            </p>
          ) : (
            <>
              <strong>{t('Com quem? Até 5 amigos')}</strong>
              <div className="pick-friends">
                {friends.map((f) => (
                  <label key={f.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(f.id)}
                      disabled={
                        friend?.id === f.id ||
                        (selected.length >= 5 && !selected.includes(f.id))
                      }
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, f.id]
                            : selected.filter((id) => id !== f.id),
                        )
                      }
                    />
                    {f.name}
                  </label>
                ))}
              </div>
            </>
          ))}
        <div className="pick-filters">
          {!category && (
            <label>
              {t('Categoria')}
              <NativeSelect
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value as Category);
                  setGenre('');
                  setGenres([]);
                  setService('');
                  setMinutes('');
                }}
              >
                {(['movie', 'series', 'game'] as const).map((k) => (
                  <option key={k} value={k}>
                    {categories[k]}
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
          <label>
            {t('Gênero')}
            <NativeSelect
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
            >
              <option value="">{t('Todos')}</option>
              {genres.map((g) => (
                <option key={g.id} value={g.id}>
                  {genreLabel(g.name)}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            {t(kind === 'game' ? 'Plataforma' : 'Assinatura no Brasil')}
            <NativeSelect
              value={service}
              onChange={(e) => setService(e.target.value)}
            >
              <option value="">{t('Qualquer')}</option>
              {kind === 'game'
                ? [
                    [6, 'PC'],
                    [167, 'PS5'],
                    [48, 'PS4'],
                    [169, 'Xbox Series X/S'],
                    [49, 'Xbox One'],
                    [130, 'Nintendo Switch'],
                    [34, 'Android'],
                    [39, 'iOS'],
                  ].map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))
                : directory.providers?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
            </NativeSelect>
          </label>
          {kind === 'movie' && (
            <label>
              {t('Duração máxima')}
              <NativeSelect
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
              >
                <option value="">{t('Sem limite')}</option>
                {[60, 90, 120, 150, 180].map((n) => (
                  <option value={n} key={n}>
                    {n} min
                  </option>
                ))}
              </NativeSelect>
            </label>
          )}
        </div>
        {directory.error && kind !== 'game' && (
          <Button variant="link" onClick={directory.retry}>
            {t('Recarregar serviços')}
          </Button>
        )}
        <label>
          <input
            type="checkbox"
            checked={unseen}
            onChange={(e) => setUnseen(e.target.checked)}
          />
          {t(
            group
              ? 'Excluir conclusões visíveis dos participantes'
              : 'Excluir títulos que já concluí',
          )}
        </label>
        <div className="pick-actions">
          <Button disabled={blocked} onClick={() => void choose(false)}>
            <Sparkles aria-hidden="true" />
            {t(group ? 'Buscar para o grupo' : 'Ver recomendações')}
          </Button>
          {!group && (
            <Button variant="outline" onClick={() => void choose(true)}>
              <Dices aria-hidden="true" />
              {t('Surpreenda-me')}
            </Button>
          )}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {busy && <output>{t('Carregando sugestões…')}</output>}
      {choices?.length === 0 && (
        <output>
          {t('Nenhum resultado nesta seleção. Tente outros filtros.')}
        </output>
      )}
      {choice && choices && (
        <article className="pick-result" aria-live="polite">
          {choice.title.coverUrl && (
            <img
              src={choice.title.coverUrl}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          <div>
            <small>
              {index + 1} / {choices.length} · {categories[choice.title.kind]}{' '}
              {choice.title.year}
            </small>
            <h3>{choice.title.title}</h3>
            <p>
              {choice.matches.length
                ? t(
                    'Afinidade com {0}',
                    choice.matches.map(genreLabel).join(', '),
                  )
                : t('Sugestão do catálogo para estes filtros')}
            </p>
            <div className="pick-actions">
              <Button
                variant="outline"
                onClick={() => setPreview(choice.title)}
              >
                {t('Ver detalhes')}
              </Button>
              {owned ? (
                <AddToListAction item={owned} onExpired={onExpired} />
              ) : (
                <QuickActions
                  key={choice.title.catalogId}
                  title={choice.title}
                  changed={changed}
                  edit={edit}
                  onExpired={onExpired}
                />
              )}
              {choices.length > 1 && (
                <Button
                  variant="ghost"
                  onClick={() => setIndex((index + 1) % choices.length)}
                >
                  {t('Outra sugestão')}
                  <ChevronRight aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </article>
      )}
      {preview && (
        <ExploreTitleDetails
          title={preview}
          items={items}
          changed={changed}
          edit={edit}
          close={() => setPreview(undefined)}
          onExpired={onExpired}
        />
      )}
    </section>
  );
}

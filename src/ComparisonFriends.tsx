import { useEffect, useEffectEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { t } from './i18n';
import {
  comparisonActions,
  reasons,
  type ComparisonFriend,
} from './comparison-access';
import './comparisons.css';

const labels = {
  request: 'Solicitar comparação de gostos',
  accept: 'Aceitar',
  decline: 'Recusar',
  cancel: 'Cancelar pedido',
  revoke: 'Revogar autorização',
  compare: 'Comparar gostos',
};
type Action = keyof typeof labels;
type Result = {
  friendId: string;
  compatibility: number | null;
  commonTitles: number;
  ratedInCommon: number;
  ratingAgreement: number | null;
  genreOverlap: number | null;
};
type Props = {
  onExpired: () => void;
  only?: string;
  selection?: {
    ids: string[];
    toggle: (id: string) => void;
    loaded: (friends: ComparisonFriend[]) => void;
  };
};

export default function ComparisonFriends({
  onExpired,
  only,
  selection,
}: Props) {
  const [friends, setFriends] = useState<ComparisonFriend[]>();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result>();
  const expired = useEffectEvent(onExpired);
  const loaded = useEffectEvent((list: ComparisonFriend[]) =>
    selection?.loaded(list),
  );
  useEffect(() => {
    const controller = new AbortController();
    function refresh() {
      setResult(undefined);
      setRevision((r) => r + 1);
    }
    window.addEventListener('nextplay:friends-changed', refresh);
    window.addEventListener('nextplay:comparisons-changed', refresh);
    void fetch('/api/social/comparisons', {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]),
    })
      .then(async (response) => {
        if (response.status === 401) return expired();
        if (!response.ok) throw Error();
        const list: ComparisonFriend[] = await response.json();
        if (controller.signal.aborted) return;
        setFriends(list);
        loaded(list);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFriends(undefined);
        loaded([]);
        setError(
          t('Não foi possível carregar os amigos. Feche e abra novamente.'),
        );
      });
    return () => {
      controller.abort();
      window.removeEventListener('nextplay:friends-changed', refresh);
      window.removeEventListener('nextplay:comparisons-changed', refresh);
    };
  }, [revision]);

  async function act(friend: ComparisonFriend, action: Action) {
    if (busy) return;
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const compare = action === 'compare';
      const path = compare
        ? '/profiles/' + friend.id + '/compare'
        : '/comparisons/' +
          (action === 'request' ? friend.id : friend.requestId) +
          '/' +
          action;
      const response = await fetch('/api/social' + path, {
        method: compare ? 'GET' : 'POST',
        signal: AbortSignal.timeout(15000),
      });
      if (response.status === 401) return onExpired();
      if (!response.ok) throw Error();
      if (compare)
        setResult({ ...(await response.json()), friendId: friend.id });
      else {
        window.dispatchEvent(new Event('nextplay:comparisons-changed'));
        window.dispatchEvent(new Event('nextplay:notifications-changed'));
      }
    } catch {
      setError(
        t('Não foi possível concluir a ação. Atualize e tente novamente.'),
      );
      setRevision((r) => r + 1);
    } finally {
      setBusy(false);
    }
  }
  const rows = only ? friends?.filter((f) => f.id === only) : friends;
  if (only && !rows?.length && !error) return null;
  return (
    <div className="comparison-panel">
      <div className="comparison-toolbar">
        <strong>
          {t(selection ? 'Com quem? Até 5 amigos' : 'Comparar gostos')}
        </strong>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setResult(undefined);
            setError('');
            setRevision((r) => r + 1);
          }}
        >
          {t('Atualizar')}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!rows && !error && <output>{t('Carregando…')}</output>}
      {rows?.length === 0 && <p>{t('Nenhuma amizade confirmada.')}</p>}
      {!!rows?.length && (
        <>
          <p>
            {t(
              'Pedir e aceitar libera a comparação e as sugestões entre vocês, sem abrir o perfil nem mostrar notas individuais. Você pode revogar depois.',
            )}
          </p>
          <ul className="comparison-rows" aria-live="polite">
            {rows.map((f) => (
              <li key={f.id}>
                <div className="comparison-line">
                  <div className="comparison-person">
                    {selection && (
                      <input
                        type="checkbox"
                        aria-label={f.name}
                        checked={f.eligible && selection.ids.includes(f.id)}
                        disabled={
                          !f.eligible ||
                          busy ||
                          (selection.ids.length >= 5 &&
                            !selection.ids.includes(f.id))
                        }
                        onChange={() => selection.toggle(f.id)}
                      />
                    )}
                    <div>
                      <strong>{f.name}</strong>
                      <small className={f.eligible ? 'comparison-ready' : ''}>
                        {t(reasons[f.reason])}
                      </small>
                    </div>
                  </div>
                  <div className="comparison-buttons">
                    {comparisonActions(f).map((action) => (
                      <Button
                        key={action}
                        type="button"
                        size="sm"
                        variant={
                          action === 'accept'
                            ? 'default'
                            : action === 'cancel' ||
                                action === 'revoke' ||
                                action === 'decline'
                              ? 'ghost'
                              : 'outline'
                        }
                        disabled={busy}
                        aria-label={t(labels[action]) + ' · ' + f.name}
                        onClick={() => void act(f, action)}
                      >
                        {t(labels[action])}
                      </Button>
                    ))}
                  </div>
                </div>
                {result?.friendId === f.id && f.eligible && (
                  <div className="comparison-summary">
                    <strong>
                      {result.compatibility == null
                        ? t(
                            'Dados insuficientes para calcular a compatibilidade.',
                          )
                        : t('{0}% de compatibilidade', result.compatibility)}
                    </strong>
                    <p>
                      {t(
                        '{0} títulos em comum · {1} notas comparáveis · concordância {2} · gêneros em comum {3}',
                        result.commonTitles,
                        result.ratedInCommon,
                        result.ratingAgreement == null
                          ? '—'
                          : result.ratingAgreement + '%',
                        result.genreOverlap == null
                          ? '—'
                          : result.genreOverlap + '%',
                      )}
                    </p>
                    <p>
                      {t(
                        'Notas em comum pesam 60% e gêneros, 40%. Quando só um dado existe, usamos apenas ele.',
                      )}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

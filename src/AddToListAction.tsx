import { useEffect, useEffectEvent, useState } from 'react';
import { ListPlus, Plus, Users, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { ApiError } from './auth';
import IconAction from './IconAction';
import { t } from './i18n';
import type { LibraryItem } from './library';
import { request, type List, type Page } from './list-api';
import { appendTitle } from './list-append';
import { notifySaved } from './notifications';

type Props = { item: LibraryItem; onExpired: () => void };

export default function AddToListAction({ item, onExpired }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconAction
        icon={ListPlus}
        label={t('Adicionar à lista')}
        variant="ghost"
        onClick={() => setOpen(true)}
      />
      {open && (
        <ListPicker
          item={item}
          onExpired={onExpired}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function ListPicker({ item, onExpired, close }: Props & { close: () => void }) {
  const [page, setPage] = useState<Page>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{
    name: string;
    description: string;
    visibility: List['visibility'];
    requestId: string;
  }>();
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 401) onExpired();
      else
        setError(
          reason instanceof ApiError
            ? reason.message
            : t('Não foi possível salvar.'),
        );
    } finally {
      setBusy(false);
    }
  }
  function load() {
    void run(async () => {
      const next = await request<Page>(
        '?scope=mine' + (page?.nextBefore ? '&before=' + page.nextBefore : ''),
      );
      setPage({ ...next, lists: [...(page?.lists || []), ...next.lists] });
    });
  }
  const expired = useEffectEvent(onExpired);
  useEffect(() => {
    // Fechar o seletor cancela a leitura sem interromper uma gravação já iniciada.
    const controller = new AbortController();
    void request<Page>('?scope=mine', 'GET', undefined, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setPage(result);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 401) expired();
        else setError(t('Não foi possível carregar.'));
      });
    return () => controller.abort();
  }, []);
  function finish(list: List) {
    notifySaved(t('Título adicionado a “{0}”.', list.name));
    close();
  }
  function append(id: string) {
    void run(async () => {
      // Lê a ordem atual e envia a revisão para não sobrescrever edições simultâneas.
      const list = await request<List>('/' + id);
      const update = appendTitle(list, item.id);
      if (!update) {
        setError(t('Este título já está na lista.'));
        return;
      }
      finish(await request<List>('/' + id, 'PATCH', update));
    });
  }
  return (
    <Dialog
      open
      onOpenChange={(value) => {
        if (!value && !busy) close();
      }}
    >
      <DialogContent className="title-list-picker">
        <DialogTitle>
          {t(draft ? 'Nova lista' : 'Adicionar à lista')}
        </DialogTitle>
        <DialogDescription>{item.title}</DialogDescription>
        {draft ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              event.stopPropagation();
              // Uma só requisição cria a lista com o título. Repetir após timeout usa a mesma chave.
              void run(async () =>
                finish(
                  await request<List>('', 'POST', {
                    ...draft,
                    itemIds: [item.id],
                  }),
                ),
              );
            }}
          >
            <label>
              {t('Nome da lista')}
              <Input
                required
                maxLength={100}
                disabled={busy}
                value={draft.name}
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
              />
            </label>
            <label>
              {t('Descrição')}
              <textarea
                rows={2}
                maxLength={1000}
                disabled={busy}
                value={draft.description}
                onChange={(event) =>
                  setDraft({ ...draft, description: event.target.value })
                }
              />
            </label>
            <label>
              {t('Quem pode ver')}
              <NativeSelect
                disabled={busy}
                value={draft.visibility}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    visibility: event.target.value as List['visibility'],
                  })
                }
              >
                <option value="private">{t('Somente eu')}</option>
                <option value="friends">{t('Meus amigos')}</option>
              </NativeSelect>
            </label>
            <Button type="submit" disabled={busy || !draft.name.trim()}>
              {t('Criar e adicionar')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setDraft(undefined);
                setError('');
              }}
            >
              {t('Voltar')}
            </Button>
          </form>
        ) : (
          <>
            <Button
              disabled={busy}
              onClick={() => {
                setError('');
                setDraft({
                  name: '',
                  description: '',
                  visibility: 'private',
                  requestId: crypto.randomUUID(),
                });
              }}
            >
              <Plus />
              {t('Nova lista')}
            </Button>
            {page?.lists.map((list) => (
              <Button
                key={list.id}
                variant="outline"
                className="list-choice"
                disabled={busy || list.count >= 100}
                onClick={() => append(list.id)}
              >
                {list.visibility === 'friends' ? <Users /> : <Lock />}
                <span>
                  {list.name}
                  <small>
                    {t(
                      list.visibility === 'friends'
                        ? 'Meus amigos'
                        : 'Somente eu',
                    )}{' '}
                    · {list.count >= 100 ? t('Lista cheia') : list.count}
                  </small>
                </span>
              </Button>
            ))}
            {page?.nextBefore && (
              <Button variant="ghost" disabled={busy} onClick={load}>
                {t('Ver mais listas')}
              </Button>
            )}
            {!page && error && (
              <Button variant="outline" disabled={busy} onClick={load}>
                {t('Tentar novamente')}
              </Button>
            )}
          </>
        )}
        {(busy || (!draft && !page && !error)) && (
          <p role="status">{t('Carregando…')}</p>
        )}
        {error && <p role="alert">{error}</p>}
      </DialogContent>
    </Dialog>
  );
}

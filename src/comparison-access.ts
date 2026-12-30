export type ComparisonFriend = {
  id: string;
  name: string;
  eligible: boolean;
  reason:
    | 'available'
    | 'individual'
    | 'private'
    | 'disabled'
    | 'my-settings'
    | 'sent'
    | 'received'
    | 'declined'
    | 'revoked'
    | 'cancelled'
    | 'cooldown';
  requestId: string | null;
};

export const reasons: Record<ComparisonFriend['reason'], string> = {
  available: 'Disponível',
  individual: 'Autorização individual ativa',
  private: 'Perfil privado',
  disabled: 'Comparação desativada pelo amigo',
  'my-settings': 'Suas configurações exigem autorização individual',
  sent: 'Aguardando resposta',
  received: 'Quer comparar gostos com você',
  declined: 'Pedido recusado',
  revoked: 'Permissão revogada',
  cancelled: 'Pedido cancelado',
  cooldown: 'Pedido encerrado. Aguarde 24 horas para solicitar novamente.',
};

export function comparisonActions(friend: ComparisonFriend) {
  if (friend.reason === 'individual') return ['compare', 'revoke'] as const;
  if (friend.eligible) return ['compare'] as const;
  if (friend.reason === 'sent') return ['cancel'] as const;
  if (friend.reason === 'received') return ['accept', 'decline'] as const;
  if (friend.reason === 'cooldown') return [] as const;
  return ['request'] as const;
}

// Uma seleção anterior só vale enquanto a amizade e a autorização continuam válidas.
export function eligibleSelection(ids: string[], friends: ComparisonFriend[]) {
  return ids.filter((id) => friends.some((f) => f.id === id && f.eligible));
}

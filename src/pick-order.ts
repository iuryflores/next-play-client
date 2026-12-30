// A surpresa começa entre as três melhores afinidades. O restante mantém a
// prioridade do motor para que "Outra sugestão" percorra opções sem repetir.
export function pickOrder<T>(
  ranked: T[],
  surprise: boolean,
  random = Math.random,
) {
  if (!surprise || ranked.length < 2) return ranked;
  const index = Math.floor(random() * Math.min(3, ranked.length));
  return [ranked[index], ...ranked.slice(0, index), ...ranked.slice(index + 1)];
}

import {
  MRR_GOAL,
  countsInGoal,
  goalClients,
  goalLevel,
} from './goalGame';

const stores = [
  { id: 1, name: 'Mega Dogão da VJ', price: 39.9, subscriptionStatus: 'ACTIVE', billingTest: false },
  { id: 2, name: 'Top Nutri Açaí', price: 39.9, subscriptionStatus: 'ACTIVE', billingTest: false },
  { id: 3, name: 'Delícias da Mari', price: 79.9, subscriptionStatus: 'ACTIVE', billingTest: false },
  { id: 4, name: 'Weper Burger', price: 199, subscriptionStatus: 'ACTIVE', billingTest: true },
  { id: 5, name: 'Loja parada', price: 99, subscriptionStatus: 'BLOCKED', billingTest: false },
];

test('só conta loja real com assinatura ativa, como o MRR do backend', () => {
  expect(countsInGoal(stores[0])).toBe(true);
  expect(countsInGoal(stores[3])).toBe(false);
  expect(countsInGoal(stores[4])).toBe(false);
  expect(goalClients(stores).map((client) => client.name)).toEqual([
    'Delícias da Mari',
    'Mega Dogão da VJ',
    'Top Nutri Açaí',
  ]);
});

test('sobe de nível nos marcos de 25, 50, 75 e 100% da meta', () => {
  expect(MRR_GOAL).toBe(4500);
  expect(goalLevel(0).level.name).toBe('Largada');
  expect(goalLevel(0).next.name).toBe('Bronze');
  expect(goalLevel(1000).toNext).toBeCloseTo(125);
  expect(goalLevel(1125).level.name).toBe('Bronze');
  expect(goalLevel(3400).level.name).toBe('Ouro');
  expect(goalLevel(3400).next.name).toBe('Meta batida');
  const done = goalLevel(5000);
  expect(done.level.name).toBe('Meta batida');
  expect(done.next).toBeNull();
  expect(done.milestones.every((milestone) => milestone.unlocked)).toBe(true);
});

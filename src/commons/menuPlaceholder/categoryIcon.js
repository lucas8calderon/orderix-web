import {
  Beef,
  Beer,
  CakeSlice,
  Coffee,
  Croissant,
  CupSoda,
  Drumstick,
  Fish,
  GlassWater,
  Hamburger,
  IceCreamBowl,
  IceCreamCone,
  Martini,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  Utensils,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';

export const DEFAULT_CATEGORY_ICON = 'utensils-crossed';

export const CATEGORY_ICON_COMPONENTS = {
  energy: Zap,
  beer: Beer,
  cocktail: Martini,
  juice: GlassWater,
  soda: CupSoda,
  coffee: Coffee,
  acai: IceCreamBowl,
  icecream: IceCreamCone,
  pizza: Pizza,
  burger: Hamburger,
  sandwich: Sandwich,
  dessert: CakeSlice,
  salad: Salad,
  soup: Soup,
  fish: Fish,
  snack: Croissant,
  chicken: Drumstick,
  meat: Beef,
  meal: Utensils,
  [DEFAULT_CATEGORY_ICON]: UtensilsCrossed,
};

// Ordem importa: as regras mais específicas vêm antes das genéricas.
const RULES = [
  ['energy', /\b(energetic\w*|monster|red ?bull|tnt|baly)\b/],
  ['beer', /\b(cervej\w*|chopp?|heineken|brahma|skol|budweiser|stella|corona|amstel)\b/],
  ['cocktail', /\b(drinks?|caipiri\w*|coquete\w*|whisky|vodka|gin|vinhos?|doses?|batidas?)\b/],
  ['juice', /\b(sucos?|vitaminas?|limonadas?|smoothies?|aguas?|agua de coco)\b/],
  ['soda', /\b(refri\w*|coca|guarana|fanta|sprite|pepsi|sodas?|latas?|bebidas?|milk ?shakes?|shakes?)\b/],
  ['coffee', /\b(cafes?|cappuccino|capuccino|expresso|espresso|chas?|chocolate quente)\b/],
  ['acai', /\b(acai\w*|cupuacu|tigelas?|barcas?)\b/],
  ['icecream', /\b(sorvetes?|picoles?|gelatos?|casquinhas?|sundae)\b/],
  ['pizza', /\b(pizzas?|calzones?|esfi[hr]+as?)\b/],
  ['burger', /\b(hamb\w*|burg\w*|smash\w*|x-\w+|lanches?)\b/],
  ['sandwich', /\b(sanduiches?|sanduba|misto|beirute|wraps?|hot ?dogs?|cachorro quente)\b/],
  ['dessert', /\b(sobremesas?|doces?|bolos?|pudins?|pudim|mousses?|paves?|tortas?|brownies?|brigadeiros?|docinhos?|delicia)\b/],
  ['salad', /\b(saladas?|bowls?|poke)\b/],
  ['soup', /\b(sopas?|caldos?)\b/],
  ['fish', /\b(peix\w*|camar\w*|frutos do mar|sushi|temaki|sashimi|japones\w*|tilapia|salmao)\b/],
  ['snack', /\b(salgad\w*|pasteis|pastel|coxinhas?|empadas?|kibes?|quibes?|esfirras?|paes?|pao)\b/],
  ['chicken', /\b(frango|galinha|asas?|coxas?|porcoes|porcao|petiscos?|fritas|batata\w*)\b/],
  ['meat', /\b(carnes?|churrasc\w*|espetos?|bifes?|picanha|costela|file|alcatra|bisteca|linguica|parmegiana)\b/],
  ['meal', /\b(marmit\w*|pratos?|almoco|jantar|refeic\w*|executivos?|pf|feijoada)\b/],
];

export function normalizeMenuText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function matchRule(text) {
  if (!text.trim()) return null;
  const found = RULES.find(([, pattern]) => pattern.test(text));
  return found ? found[0] : null;
}

/**
 * Escolhe o ícone pelo nome da categoria e, se ela não disser nada, pelo nome do produto.
 * Categoria que nenhuma regra reconhece cai nos talheres.
 */
export function categoryIconKey(categoryName, productName) {
  return matchRule(normalizeMenuText(categoryName))
    || matchRule(normalizeMenuText(productName))
    || DEFAULT_CATEGORY_ICON;
}

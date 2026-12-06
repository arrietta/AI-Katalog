import { BatteryCharging, Cable, Gift, Glasses, Smartphone, Sparkles, Watch, Shield, Headphones } from 'lucide-react';

const CATEGORY_META = {
  phone: { label: 'Смартфоны', icon: Smartphone },
  'power banks': { label: 'Повербанки', icon: BatteryCharging },
  chargers: { label: 'Зарядные устройства', icon: Cable },
  'phone case': { label: 'Чехлы', icon: Shield },
  'mobile accessories': { label: 'Аксессуары', icon: Headphones },
  'smart watch': { label: 'Смарт-часы', icon: Watch },
  'phone glasses': { label: 'Защитные стёкла', icon: Glasses },
  gifts: { label: 'Подарки', icon: Gift },
};

export function categoryMeta(name = '') {
  return CATEGORY_META[name.toLowerCase()] || { label: name, icon: Sparkles };
}

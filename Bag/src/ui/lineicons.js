// 2.6: line icons in place of category emoji. A category whose emoji is in
// this list shows the matching line icon in its own colour; any other emoji
// (one you picked yourself) still shows as the emoji.
import React from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';

const F = (name) => ({ set: 'f', name });
const M = (name) => ({ set: 'm', name });

export const LINE = {
  '🏠': F('home'), '🛒': F('shopping-cart'), '🍜': M('noodles'), '🚌': M('bus'), '💡': M('lightbulb-outline'), '📱': F('smartphone'),
  '💻': F('monitor'), '🎁': F('gift'), '🎀': F('gift'), '🎬': F('film'), '🏷️': F('tag'), '👕': M('tshirt-crew-outline'), '💊': M('pill'),
  '💰': F('dollar-sign'), '💳': F('credit-card'), '💵': M('cash'), '💼': F('briefcase'), '📈': F('trending-up'), '📚': F('book-open'),
  '📦': F('package'), '🔁': F('repeat'), '🛋️': M('sofa-outline'), '🧰': F('tool'), '🧴': M('lotion-outline'), '🫙': M('piggy-bank-outline'),
  '🏦': M('bank-outline'), '↩️': F('corner-up-left'), '❔': F('help-circle'), '☕': F('coffee'), '🍔': F('coffee'), '🚗': F('truck'), '⚡': F('zap'),
  '🎵': F('music'), '👥': F('users'), '🤝': F('users'), '❤️': F('heart'), '💇': F('scissors'), '🌐': F('globe'), '📺': F('tv'), '🛍️': F('shopping-bag'),
  '🏋️': F('activity'), '🏥': F('activity'), '📍': F('map-pin'), '#': F('hash'),
};

export const hasLine = (emoji) => !!LINE[emoji];

export function LineIcon({ emoji, size, color }) {
  const l = LINE[emoji];
  if (!l) return null;
  return l.set === 'm' ? <MaterialCommunityIcons name={l.name} size={size * 1.08} color={color} /> : <Feather name={l.name} size={size} color={color} />;
}

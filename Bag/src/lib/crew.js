// 2.8: the harbour crew. The same names for everyone, so they can become
// Bag's own. Each one stands for one kind of money and only comes out when
// your records give them a reason. None of them changes a number.
export const CREW = [
  { id: 'toru', name: 'Toru', title: 'the Iron Shell', emoji: '🐢', role: 'Bills', line: 'Bills first.', means: 'Money kept aside for bills before your next pay (your safety margin is his shell).', when: 'Swims in the clear water every day a bill is due in the next 3 days. On a bad week he waits on the first day below 0.' },
  { id: 'kai', name: 'Kai', title: 'Stormwake', emoji: '⛵', role: 'Payday', line: 'Pay first goes to the shell.', means: 'Your pay.', when: 'On the promenade from 3 days before payday. On payday the traffic speeds up and people dance.' },
  { id: 'zara', name: 'Zara', title: 'of the Red Aisle', emoji: '🛒', role: 'Groceries', line: 'List first, then the shop.', means: 'Groceries.', when: 'The day of a grocery record and the day after. Your most used shop drives the truck on the road.' },
  { id: 'kenzo', name: 'Kenzo', title: 'Keeper of the Stash', emoji: '🫙', role: 'Jars', line: 'A little, every pay.', means: 'Money in your jars (the sand and the treasure chest under the water).', when: 'For a week after you move money into a jar.' },
  { id: 'nova', name: 'Nova', title: 'Skybreaker', emoji: '🧗', role: 'Goal', line: 'One step a week.', means: 'Your first goal.', when: 'Whenever you have a goal. When you reach one, the whole city lights up and your boat becomes a yacht.' },
  { id: 'jett', name: 'Jett', title: 'the Midnight Barista', emoji: '☕', role: 'Coffee', line: 'One cup, counted.', means: 'Coffee, from the names of your records.', when: 'On days you log a coffee. Log one and his gull flies off with the cup.' },
  { id: 'rio', name: 'Rio', title: 'the Hungry Blade', emoji: '🐕', role: 'Wants', line: 'Want it, or need it?', means: 'Wants, and takeaways.', when: 'When wants go over your split this week. Rubbish floats on the water too.' },
  { id: 'raven', name: 'Raven', title: 'the Unbroken', emoji: '🐈', role: 'Streak', line: 'Day three. Keep going.', means: 'Days in a row with no wants.', when: 'From 3 days in a row. The sandcastle on the promenade grows a level each day.' },
];
export const DOOM = { id: 'doom', name: 'Doom', emoji: '⛈️', means: 'The storm that comes when things go wrong at once.', when: 'Only at 3 or more bad signs: a day below 0, wants over your split, a bill overdue, or To spend under 0. Everyone but Toru leaves. He wrecks the picture, never your numbers, and Toru\'s lighthouse drives him off once you fix the signs. Each time, he gets a crack.' };
export const crewById = Object.fromEntries(CREW.map((c) => [c.id, c]));

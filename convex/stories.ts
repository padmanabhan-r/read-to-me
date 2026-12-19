// The stories that come with the app. All are in the public domain and were
// taken from Wikisource: Beatrix Potter's The Tale of Peter Rabbit (1901,
// lightly shortened) and two of Joseph Jacobs' The Fables of Aesop (1894).

export type Story = {
  id: string;
  title: string;
  author: string;
  source: string;
  pages: string[];
};

// Short pages, broken only between paragraphs, so a young reader never faces
// a wall of text. A single long paragraph stays whole on its own page.
export function paginate(paragraphs: string[], maxWords = 45): string[] {
  const pages: string[] = [];
  let current: string[] = [];
  let count = 0;
  for (const p of paragraphs) {
    const words = p.split(/\s+/).filter(Boolean).length;
    if (current.length > 0 && count + words > maxWords) {
      pages.push(current.join("\n"));
      current = [];
      count = 0;
    }
    current.push(p);
    count += words;
  }
  if (current.length > 0) pages.push(current.join("\n"));
  return pages;
}

const peterRabbit = [
  "Once upon a time there were four little Rabbits, and their names were Flopsy, Mopsy, Cotton-tail, and Peter.",
  "They lived with their Mother in a sand-bank, underneath the root of a very big fir-tree.",
  "'Now, my dears,' said old Mrs. Rabbit one morning, 'you may go into the fields or down the lane, but don't go into Mr. McGregor's garden.",
  "'Your Father had an accident there; he was put in a pie by Mrs. McGregor.",
  "'Now run along, and don't get into mischief. I am going out.'",
  "Then old Mrs. Rabbit took a basket and her umbrella, and went through the wood to the baker's. She bought a loaf of brown bread and five currant buns.",
  "Flopsy, Mopsy, and Cotton-tail, who were good little bunnies, went down the lane to gather blackberries;",
  "But Peter, who was very naughty, ran straight away to Mr. McGregor's garden,",
  "And squeezed under the gate!",
  "And then he ate some radishes;",
  "And then, feeling rather sick, he went to look for some parsley.",
  "But round the end of a cucumber frame, whom should he meet but Mr. McGregor!",
  "Mr. McGregor was on his hands and knees planting out young cabbages, but he jumped up and ran after Peter, waving a rake and calling out, 'Stop thief!'",
  "Peter was most dreadfully frightened; he rushed all over the garden, for he had forgotten the way back to the gate.",
  "He lost one of his shoes among the cabbages,",
  "And the other shoe amongst the potatoes.",
  "After losing them, he ran on four legs and went faster, so that I think he might have got away altogether",
  "If he had not unfortunately run into a gooseberry net, and got caught by the large buttons on his jacket. It was a blue jacket with brass buttons, quite new.",
  "Peter gave himself up for lost, and cried big tears; but his sobs were overheard by some friendly sparrows, who flew to him in great excitement, and implored him to exert himself.",
  "Mr. McGregor came up with a sieve, which he intended to pop upon the top of Peter; but Peter wriggled out just in time, leaving his jacket behind him,",
  "And rushed into the tool-shed, and jumped into a can. It would have been a beautiful thing to hide in, if it had not had so much water in it.",
  "Mr. McGregor was quite sure that Peter was somewhere in the tool-shed, perhaps hidden underneath a flower-pot. He began to turn them over carefully, looking under each.",
  "Presently Peter sneezed, 'Kertyschoo!' Mr. McGregor was after him in no time,",
  "And tried to put his foot upon Peter, who jumped out of a window, upsetting three plants. The window was too small for Mr. McGregor, and he was tired of running after Peter. He went back to his work.",
  "Peter sat down to rest; he was out of breath and trembling with fright, and he had not the least idea which way to go. Also he was very damp with sitting in that can.",
  "After a time he began to wander about, going lippity, lippity, not very fast, and looking all round.",
  "He found a door in a wall; but it was locked, and there was no room for a fat little rabbit to squeeze underneath.",
  "An old mouse was running in and out over the stone door-step, carrying peas and beans to her family in the wood. Peter asked her the way to the gate, but she had such a large pea in her mouth that she could not answer. She shook her head at him. Peter began to cry again.",
  "Then he tried to find his way straight across the garden, but he became more and more puzzled. There surely never was such a garden for cabbages! Hundreds and hundreds of them; and Peter was not tall enough to see over them, and felt too sick to eat them. It was just like a very bad dream!",
  "In the middle of the garden he came to a pond where Mr. McGregor filled his water-cans. A white cat was staring at some gold-fish; she sat very, very still, but now and then the tip of her tail twitched as if it were alive. Peter thought it best to go away without speaking to her; he had heard about cats from his cousin, little Benjamin Bunny.",
  "He went towards the tool-shed again, but suddenly there was a most peculiar noise: scr-r-ritch, scratch, scratch, scritch. Peter scuttered underneath the bushes. Then some one began to sing 'Three blind mice, three blind mice!' It sounded disagreeable to Peter; it made him feel as though his own tail were going to be cut off: his fur stood on end.",
  "After a time, as nothing happened, Peter came out, and climbed upon a wheel-barrow, and peeped over. The first thing he saw was Mr. McGregor hoeing onions. His back was turned towards Peter, and beyond him was the gate!",
  "Mr. McGregor caught sight of him at the corner, but Peter did not care. He slipped underneath the gate, and was safe at last in the wood outside the garden.",
  "Mr. McGregor hung up the little jacket and the shoes for a scare-crow to frighten the blackbirds.",
  "Peter never stopped running or looked behind him till he got home to the big fir-tree.",
  "He was so tired that he flopped down upon the nice soft sand on the floor of the rabbit-hole, and shut his eyes. His Mother was busy cooking; she wondered what he had done with his clothes. It was the second little jacket and pair of shoes that Peter had lost in a fortnight!",
  "I am sorry to say that Peter was not very well during the evening in consequence of having eaten too much in Mr. McGregor's garden.",
  "His mother put him to bed, and made some camomile tea; and she gave a dose of it to Peter! 'One table-spoonful to be taken at bed-time.'",
  "But Flopsy, Mopsy, and Cotton-tail had bread and milk and blackberries for supper.",
];

const hareAndTortoise = [
  'The Hare was once boasting of his speed before the other animals. "I have never yet been beaten," said he, "when I put forth my full speed. I challenge any one here to race with me."',
  'The Tortoise said quietly: "I accept your challenge."',
  '"That is a good joke," said the Hare; "I could dance round you all the way."',
  '"Keep your boasting till you\'ve beaten," answered the Tortoise. "Shall we race?"',
  "So a course was fixed and a start was made. The Hare darted almost out of sight at once, but soon stopped and, to show his contempt for the Tortoise, lay down to have a nap.",
  "The Tortoise plodded on and plodded on, and when the Hare awoke from his nap, he saw the Tortoise just near the winning-post and could not run up in time to save the race. Then said the Tortoise:",
  '"Plodding wins the race."',
];

const lionAndMouse = [
  "Once when a Lion was asleep a little Mouse began running up and down upon him; this soon wakened the Lion, who placed his huge paw upon him, and opened his big jaws to swallow him.",
  '"Pardon, O King," cried the little Mouse; "forgive me this time, I shall never forget it: who knows but what I may be able to do you a turn some of these days?"',
  "The Lion was so tickled at the idea of the Mouse being able to help him, that he lifted up his paw and let him go.",
  "Some time after the Lion was caught in a trap, and the hunters, who desired to carry him alive to the King, tied him to a tree while they went in search of a waggon to carry him on.",
  "Just then the little Mouse happened to pass by, and seeing the sad plight in which the Lion was, went up to him and soon gnawed away the ropes that bound the King of the Beasts.",
  '"Was I not right?" said the little Mouse.',
  "Little friends may prove great friends.",
];

export const builtInStories: Story[] = [
  {
    id: "hare-and-tortoise",
    title: "The Hare and the Tortoise",
    author: "Aesop, told by Joseph Jacobs (1894)",
    source: "https://en.wikisource.org/wiki/The_Fables_of_%C3%86sop_(Jacobs)/The_Hare_and_the_Tortoise",
    pages: paginate(hareAndTortoise, 30),
  },
  {
    id: "lion-and-mouse",
    title: "The Lion and the Mouse",
    author: "Aesop, told by Joseph Jacobs (1894)",
    source: "https://en.wikisource.org/wiki/The_Fables_of_%C3%86sop_(Jacobs)/The_Lion_and_the_Mouse",
    pages: paginate(lionAndMouse, 35),
  },
  {
    id: "peter-rabbit",
    title: "The Tale of Peter Rabbit",
    author: "Beatrix Potter (1901)",
    source: "https://en.wikisource.org/wiki/The_Tale_of_Peter_Rabbit_(1901)",
    pages: paginate(peterRabbit, 45),
  },
];

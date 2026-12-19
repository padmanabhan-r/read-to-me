import hare from "../assets/stories/hare-and-tortoise.webp";
import lion from "../assets/stories/lion-and-mouse.webp";
import peter from "../assets/stories/peter-rabbit.webp";
import fromALink from "../assets/stories/from-a-link.webp";

// One drawing for each built-in story, shown on its shelf card, at the top of its first page and on its end card.
// Every story brought in from a link shares one house drawing. The size is fixed (3:2) so a page never shifts when the image loads.
const pictures: Record<string, { src: string; alt: string }> = {
  "hare-and-tortoise": { src: hare, alt: "The hare asleep under a tree while the tortoise plods on towards the finish." },
  "lion-and-mouse": { src: lion, alt: "A little mouse gnawing the ropes of the net that holds the lion." },
  "peter-rabbit": { src: peter, alt: "Peter Rabbit squeezing under the gate into the vegetable garden." },
};
const fromLink = { src: fromALink, alt: "An open storybook with a little path winding up out of its pages to hills and a cottage." };

export function StoryPicture({ storyId, className = "" }: { storyId: string | null | undefined; className?: string }) {
  const p = storyId ? (pictures[storyId] ?? fromLink) : undefined;
  if (!p) return null;
  return (
    <img
      src={p.src}
      alt={p.alt}
      width={1200}
      height={800}
      decoding="async"
      className={`block aspect-[3/2] h-auto w-full rounded-lg object-cover ${className}`}
    />
  );
}

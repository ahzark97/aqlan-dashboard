import type { CSSProperties, ReactNode } from "react";

// Spacing on the landing page: SECTION between sections, 10 from a heading to
// its content and between blocks, 5 between cards, 6 inside a card.
export const SECTION = "scroll-mt-10! px-4 py-10 sm:scroll-mt-4! sm:px-6 sm:py-16";

// Three titles arrive word by word while they scroll into view, each in a way
// that suits what it says; the others simply stand there (globals.css, .word-*):
//   tidy    scattered and crooked, then straight        (the notebook)
//   light   dim, then switched on in gold, one by one   (works by itself)
//   focus   out of focus, then sharp                    (meet the maker)
export type Move = "tidy" | "light" | "focus";
const CROOKED = [[-1.6, 0.7, -9], [1.2, -0.9, 7], [-0.8, 1.1, 12], [1.7, 0.5, -11], [-1.3, -0.8, 8]]; // em, em, degrees

// *otomatis* in a title is in the main button's orange (.word-mark). Marks go
// around the word, not its comma.
// Without "move" the words land one after another when the page opens (.word).
// solid: they only settle, never fade, so they can be read from the first moment.
export function Words({ children, move, solid, from = 0 }: { children: string; move?: Move; solid?: boolean; from?: number }) {
  return children.split(" ").map((word, i) => {
    const [before, mark, after] = word.split("*");
    const [x, y, r] = CROOKED[i % CROOKED.length];
    return (
      <span key={i}>
        {i > 0 && " "}
        <span className={move ? `word word-scroll word-${move}` : solid ? "word word-solid" : "word"} style={{ "--i": i + from, "--x": `${x}em`, "--y": `${y}em`, "--r": `${r}deg` } as CSSProperties}>{before}{mark && <span className="word-mark">{mark}</span>}{after}</span>
      </span>
    );
  });
}

// Words that come in slowly, once, when they scroll into view (reveal.tsx):
// "rise" from below, "soft" out of a blur. "from" continues an earlier row.
export type Reveal = "rise" | "soft";
export function SlowWords({ children, reveal, from = 0 }: { children: string; reveal: Reveal; from?: number }) {
  return children.split(" ").map((word, i) => (
    <span key={i}>{i > 0 && " "}<span className={`reveal reveal-${reveal} inline-block`} style={{ "--i": i + from } as CSSProperties}>{word}</span></span>
  ));
}

export function Title({ children, move, reveal }: { children: string; move?: Move; reveal?: Reveal }) {
  return <h2 className="text-balance text-[2rem] leading-[1.1] tracking-[-0.02em] sm:text-5xl">{move ? <Words move={move}>{children}</Words> : reveal ? <SlowWords reveal={reveal}>{children}</SlowWords> : children}</h2>;
}

// How a section starts. On a phone always from the left, like the text below
// it. On a computer the title stands left with its line beside it; "center" is
// for the two sections that show one thing in the middle (demo and prices).
export function SectionHead({ title, move, reveal, center, children }: { title: string; move?: Move; reveal?: Reveal; center?: boolean; children?: ReactNode }) {
  return (
    <div className={"mb-7 sm:mb-10 " + (center ? "mx-auto max-w-3xl sm:text-center" : "lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-end lg:gap-12")}>
      <Title move={move} reveal={reveal}>{title}</Title>
      {children && <p className={"mt-3 max-w-2xl text-pretty text-air-soft sm:mt-4 sm:text-lg [&_strong]:font-bold " + (center ? "sm:mx-auto sm:text-balance" : "lg:mt-0 lg:pb-1")}>{reveal && typeof children === "string" ? <SlowWords reveal={reveal} from={title.split(" ").length + 2}>{children}</SlowWords> : children}</p>}
    </div>
  );
}

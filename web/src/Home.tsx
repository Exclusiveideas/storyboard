import { Mark } from "./icons.tsx";

/** The way to the front page, with the name written out where there's room. */
export const Home = ({ short }: { short?: boolean }) => (
  <a className="home" href="/" aria-label="Storyboard, front page">
    <Mark />
    {!short && <b>Storyboard</b>}
  </a>
);

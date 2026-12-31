import { Back, Mark } from "./icons.tsx";

/** The way to the front page, with the name written out. */
export const Home = () => (
  <a className="home" href="/" aria-label="Storyboard, front page">
    <Mark />
    <b>Storyboard</b>
  </a>
);

/** One step back. It always says where it goes. */
export const GoBack = ({ to, children }: { to: string; children: string }) => (
  <a className="plain" href={to}>
    <Back /> {children}
  </a>
);

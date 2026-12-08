import HomeReveal from "../home/HomeReveal";

/** A quick, small entrance profile isolated from Home 1's motion. */
export default function HomeTwoReveal({ y = 8, delay = 0, ...props }) {
  return <HomeReveal {...props} y={Math.min(y, 10)} delay={Math.min(delay, .12)} duration={.44} />;
}

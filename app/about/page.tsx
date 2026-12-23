import type { Metadata } from "next";
import Link from "next/link";
import { exercises } from "../exercises";

export const metadata: Metadata = {
  title: "About",
  description: "What Brain Dumbell is, and what research says about brain training.",
};

const sources = [
  {
    cite: "Owen et al. (2010). Putting brain training to the test. Nature, 465, 775–778.",
    href: "https://doi.org/10.1038/nature09042",
  },
  {
    cite: "Uttal et al. (2013). The malleability of spatial skills: A meta-analysis of training studies. Psychological Bulletin, 139(2), 352–402.",
    href: "https://doi.org/10.1037/a0028446",
  },
  {
    cite: "Simons et al. (2016). Do “brain-training” programs work? Psychological Science in the Public Interest, 17(3), 103–186.",
    href: "https://doi.org/10.1177/1529100616661983",
  },
  {
    cite: "Melby-Lervåg, Redick & Hulme (2016). Working memory training does not improve performance on measures of intelligence or other measures of “far transfer”. Perspectives on Psychological Science, 11(4), 512–534.",
    href: "https://doi.org/10.1177/1745691616635612",
  },
  {
    cite: "Sala et al. (2019). Near and far transfer in cognitive training: A second-order meta-analysis. Collabra: Psychology, 5(1), 18.",
    href: "https://doi.org/10.1525/collabra.203",
  },
  {
    cite: "Coe et al. (2026). Impact of cognitive training on claims-based diagnosed dementia over 20 years: Evidence from the ACTIVE study. Alzheimer’s & Dementia: TRCI, 12(1), e70197.",
    href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12884427/",
  },
  {
    cite: "Dickens (2026). Reanalyzing the impact of cognitive training over 20 years in the ACTIVE study. Alzheimer’s & Dementia: TRCI, 12(2), e70280.",
    href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13284741/",
  },
];

export default function AboutPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-12">
      <section className="flex flex-col gap-4 pt-6">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">About</p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">What is Brain Dumbell?</h1>
        <p className="text-lg leading-8 text-muted">
          Brain Dumbell is a free collection of {exercises.length} short exercises for memory,
          attention, speed, reasoning, language and coordination. Each one takes a few minutes and runs in
          your browser. Many are based on classic tasks from cognitive
          psychology, such as the Stroop, Flanker, Corsi block, n-back, Trail Making and mental
          rotation tests.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Does brain training work?</h2>
        <p className="leading-7">
          Studies consistently find that people
          improve on the exercises they train.
          However, there is little evidence for improvement in general intelligence or
          everyday thinking for most of the tasks. (Owen et al.,
          2010; Simons et al., 2016; Melby-Lervåg et al., 2016; Sala et al., 2019).
        </p>
        <p className="leading-7">
          There are a still some bright spots. Studies showed that practising spatial skills like mental rotation improves other
          spatial tasks. (Uttal et al., 2013). In the long-running ACTIVE trial,
          older adults who did speed training plus booster sessions were diagnosed with dementia
          about 25% less often over 20 years (Coe et al., 2026), though researchers still debate
          that result (Dickens, 2026). So treat Brain Dumbell as practice for specific skills and a
          fun way to check how sharp you feel today.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Sources</h2>
        <ol className="flex flex-col gap-2 text-sm leading-6 text-muted">
          {sources.map((s) => (
            <li key={s.href}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent"
              >
                {s.cite}
              </a>
            </li>
          ))}
        </ol>
      </section>

      <Link
        href="/"
        className="self-start rounded-full bg-accent px-6 py-2.5 font-semibold text-white transition hover:opacity-90"
      >
        Browse the exercises
      </Link>
    </div>
  );
}

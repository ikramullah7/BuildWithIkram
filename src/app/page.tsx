import Link from "next/link";
import { Arrow } from "@/components/icons";
import { Button, Eyebrow, SectionHeading } from "@/components/ui";

import { challenges } from "@/lib/challenges";
import { videos } from "@/lib/videos";
import { VideoEmbed } from "@/components/article-tools";
import { site } from "@/config/site";
import { metadata as meta } from "@/lib/seo";
export const metadata = meta(
  "Learn, practise and build",
  site.description,
  "/",
);
const videoPreviews = [
  {
    title: "Get started with Linux",
    symbol: ">_",
    preview: "A first look at your Linux workspace",
    copy: "A planned introduction to the environment you’ll use for practical lessons.",
  },
  {
    title: "Understand the command line",
    symbol: "~/",
    preview: "Watch → pause → try it yourself",
    copy: "A planned walkthrough of moving around folders and reading command output.",
  },
  {
    title: "Think through a small automation",
    symbol: "↳",
    preview: "One task · clear steps · a useful check",
    copy: "A planned look at breaking a repeatable task into steps you can check.",
  },
];
export default function Home() {
  return (
    <>
      <section className="hero container">
        <div className="hero-copy">
          <Eyebrow>Build your understanding</Eyebrow>
          <h1>
            Learn a little.
            <br />
            <span>Build something real.</span>
          </h1>
          <p>
            I’m Ikram.
            <br />
            Follow practical lessons, try the steps on your own computer and
            check your understanding. Keep your progress and return to the next
            milestone when you are ready.
          </p>
          <div className="hero-actions">
            <Button href="/learn/">
              Explore learning
              <Arrow />
            </Button>
          </div>
        </div>
        <div className="learning-cycle" aria-label="How learning works">
          <p className="eyebrow">One practical step at a time</p>
          <ol>
            {[
              [
                "01",
                "Watch and understand",
                "Start with the video, then use the lesson notes to guide your practice.",
              ],
              [
                "02",
                "Practise on your computer",
                "Try the steps and confirm the practical activities yourself.",
              ],
              [
                "03",
                "Check your understanding and retry",
                "Answer a quiz, read the feedback and try again if you need to.",
              ],
              [
                "04",
                "Reach the next milestone",
                "Complete the requirements to unlock the next lesson.",
              ],
            ].map(([number, title, copy]) => (
              <li key={number}>
                <span>{number}</span>
                <div>
                  <h2>{title}</h2>
                  <p>{copy}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="learning-cycle-note">
            Practical activities are self-confirmed. Quizzes check
            understanding.
          </p>
        </div>
      </section>
      <section className="section container learning-videos">
        <SectionHeading
          label="Watch, then try"
          title="See a practical lesson take shape"
          href="/videos/"
          link="Explore videos"
        />
        <p className="learning-section-intro">
          Start with a video, pause to try the steps, then check what you’ve
          learnt.
        </p>
        <div className="learning-video-grid">
          {videos.length
            ? videos.slice(0, 3).map((video) => (
                <article key={video.id} className="learning-video-card">
                  <VideoEmbed id={video.id} title={video.title} />
                  <h3>{video.title}</h3>
                  <p>{video.description}</p>
                </article>
              ))
            : videoPreviews.map((video) => (
                <article className="learning-video-card" key={video.title}>
                  <div className="learning-video-placeholder">
                    <div className="learning-preview-bar" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <span>Lesson preview</span>
                    </div>
                    <div className="learning-preview-screen" aria-hidden="true">
                      <span className="learning-preview-symbol">
                        {video.symbol}
                      </span>
                      <code>{video.preview}</code>
                    </div>
                    <span className="learning-preview-caption">
                      Illustration · Video coming soon
                    </span>
                  </div>
                  <p className="eyebrow">Planned video</p>
                  <h3>{video.title}</h3>
                  <p>{video.copy}</p>
                </article>
              ))}
        </div>
      </section>
      <section className="section learning-challenges">
        <div className="container">
          <SectionHeading
            label="Put it into practice"
            title="Small challenges. Something to work towards."
            href="/challenges/"
            link="View all challenges"
          />
          <p className="learning-section-intro">
            Try a focused task after a lesson. These ten challenge topics are
            previews; the full briefs are coming soon.
          </p>
          <ol className="home-challenge-list">
            {challenges.map((challenge, index) => (
              <li key={challenge.slug}>
                <span className="learning-challenge-number" aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <p className="learning-challenge-topic">{challenge.topic}</p>
                  <h3>
                    <Link href={`/challenges/#${challenge.slug}`}>
                      {challenge.title}
                    </Link>
                  </h3>
                </div>
                <span className="learning-coming-soon">Coming soon</span>
              </li>
            ))}
          </ol>
          <Link className="text-link" href="/challenges/">
            See the challenge previews
            <Arrow />
          </Link>
        </div>
      </section>
      <section className="section container learning-next-step">
        <div>
          <Eyebrow>Keep learning</Eyebrow>
          <h2>Start with one lesson.</h2>
          <p>
            Follow the instructions, practise at your own pace and check your
            understanding before moving on.
          </p>
        </div>
        <Button href="/learn/">
          Find a lesson
          <Arrow />
        </Button>
      </section>
    </>
  );
}

import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Section";
import { Reveal } from "@/components/visual/Reveal";

type CtaBandProps = {
  title?: string;
  description?: string;
  primaryHref?: string;
  primaryLabel?: string;
};

export function CtaBand({
  title = "Ready to talk?",
  description = "Send a message. General questions and project ideas are both welcome. We reply with a clear next step.",
  primaryHref = "/contact",
  primaryLabel = "Talk to us",
}: CtaBandProps) {
  return (
    <section className="section-y">
      <Container>
        <Reveal variant="fade">
          <div className="glass-modal spotlight px-6 py-14 text-center md:px-12 md:py-20">
            <p className="eyebrow">Next step</p>
            <h2 className="font-display text-skywash mx-auto mt-5 max-w-3xl text-balance text-3xl leading-[1.16] md:text-[44px]">
              {title}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-ink-700 md:text-lg">{description}</p>
            <div className="mt-8 flex justify-center">
              <Button href={primaryHref} size="lg">
                {primaryLabel}
              </Button>
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

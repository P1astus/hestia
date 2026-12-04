import { HearthBackdrop, RefractFilter } from "@/components/hearth-backdrop";
import { HomeFooter, HomeHeader, HomeHero, HomeHow, HomeViews, PhonePreview } from "@/components/home-content";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <HomeHeader />
      <main className="flex-1">
        <HomeHero>
          <PhonePreview filter={<RefractFilter />}>
            <HearthBackdrop seed="p_lena" contained />
          </PhonePreview>
        </HomeHero>
        <HomeHow />
        <HomeViews />
      </main>
      <HomeFooter />
    </div>
  );
}

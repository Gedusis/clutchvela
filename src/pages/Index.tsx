import { Header } from "@/components/sections/Header";
import { PriceCalculator } from "@/components/calculator/PriceCalculator";
import { Bundles } from "@/components/sections/Bundles";
import { Footer } from "@/components/sections/Footer";

export default function Configure() {
  return <div className="min-h-screen bg-background text-foreground"><Header /><main id="main-content"><PriceCalculator /><Bundles /></main><Footer /></div>;
}
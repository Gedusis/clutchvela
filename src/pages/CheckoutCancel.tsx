import { Link } from "react-router-dom";
import { Header } from "@/components/sections/Header";
import { Button } from "@/components/ui/button";
import { XCircle, ArrowLeft } from "lucide-react";

/** Landing page when a user cancels a Stripe Checkout session. */
const CheckoutCancel = () => (
  <div className="min-h-screen bg-background">
    <Header />
    <main id="main-content" className="container max-w-2xl py-16">
      <div className="rounded-3xl border border-destructive/30 bg-gradient-to-br from-destructive/10 via-card to-card p-10 text-center">
        <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-destructive/20 text-destructive">
          <XCircle className="h-9 w-9" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">Checkout cancelled</h1>
        <p className="mt-2 text-muted-foreground">
          You left Stripe Checkout. View your order status in the dashboard.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button asChild variant="hero">
            <Link to="/#calculator"><ArrowLeft className="mr-1 h-4 w-4" /> Back to calculator</Link>
          </Button>
          <Button asChild variant="outline"><Link to="/dashboard">Go to dashboard</Link></Button>
        </div>
      </div>
    </main>
  </div>
);

export default CheckoutCancel;
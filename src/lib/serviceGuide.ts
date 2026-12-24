import { supabase } from "@/integrations/supabase/client";
import { VALORANT_RANKS } from "@/data/pricing";

export type GuideContext = { language: "en" | "lt"; game?: "valorant" | "cs2"; service?: string; boostService?: "rank" | "map" | "wingman"; from?: number; to?: number; fromRating?: number; toRating?: number };
export type GuideAction = { label: string; href?: string; question?: string; handoff?: boolean };
export type GuideReply = { text: string; actions: GuideAction[]; context: GuideContext; private?: boolean };

export async function guideReply(question: string, previous: GuideContext): Promise<GuideReply | null> {
  const q = question.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const language = /\b(pamirsau|slaptazod|past|uzsakym|noriu|kiek|kur|pagalb|mokejim|apmokej|lietuviskai|zaidim|taip|nuo|iki)/.test(q) ? "lt"
    : /\b(forgot|password|email|order|payment|help|want|how|english)\b/.test(q) ? "en" : previous.language;
  const context = {...previous, language};
  if (/valoran/.test(q) && context.game !== "valorant") Object.assign(context,{game:"valorant",boostService:"rank",from:undefined,to:undefined,fromRating:undefined,toRating:undefined});
  if (/cs2|counter.?strike|cese/.test(q) && context.game !== "cs2") Object.assign(context,{game:"cs2",boostService:"rank",from:undefined,to:undefined,fromRating:undefined,toRating:undefined});
  const lt = language === "lt";
  const text = (en: string, lithuanian: string) => lt ? lithuanian : en;
  const support: GuideAction = { label: text("Talk to a person", "Kalbėti su komanda"), handoff: true };
  const make = (message: string, actions: GuideAction[] = [support], privateData = false): GuideReply => ({text:message,actions:actions.map(action=>{
    if(!action.href||!context.game)return action;
    const url=new URL(action.href,'https://clutchvela.com');
    if(['/coaching','/configure'].includes(url.pathname)){
      url.searchParams.set('game',context.game);
      if(url.pathname==='/configure'&&!url.searchParams.has('service'))url.searchParams.set('service',context.game==='cs2'?context.boostService||'rank':'rank');
      return {...action,href:url.pathname+url.search+url.hash};
    }return action;
  }),context,private:privateData});
  if (/practice history|training history|practice calendar|routine builder|build.*routine|personal routine|treniruo|asmenin.*rutin/.test(q)) return make(text("A human coach diagnoses your weak areas and builds a private custom routine. Discuss your goals with the team.","Treneris įvertina silpnąsias vietas ir parengia individualią rutiną. Aptark tikslus su komanda."),[{label:text("Coaching","Treniravimas"),href:"/coaching"},support]);
  if (/saved quote|saved estimate|issaugot.*pasiulym|issaugot.*kain/.test(q)) return make(text("Your saved quotes are kept on this browser. Restore a selection in the calculator; checkout recalculates its current price.","Pasiūlymai saugomi šioje naršyklėje. Atkurk pasirinkimus skaičiuoklėje; prieš apmokėjimą kaina perskaičiuojama."),[{label:text("Saved quotes","Išsaugoti pasiūlymai"),href:"/configure#saved-quotes"},support]);
  if (/book.*coach|coaching session|rezervuo.*tren/.test(q) && !/faceit/.test(q)) return make(text("Choose your game and plan, then arrange a time after payment.","Pasirink žaidimą ir planą, o sumokėjęs susitark dėl laiko."),[{label:text("Build my plan","Sudaryti planą"),href:"/coaching#coaching-packages"},support]);
  if (/upload.*clip|compare.*clip|timestamp|ikelti.*klip/.test(q)) return make(text("For a paid game analysis, share a view-only clip link and timestamp in your order chat.","Apmokėję žaidimo analizę, užsakymo pokalbyje pateikite tik peržiūrai skirtą nuorodą ir laiko žymą."),[{label:text("My orders","Mano užsakymai"),href:"/dashboard"},support]);
  if (/lietuviskai|\bin english\b/.test(q)) return make(text("I can help with account recovery, services, payments and your orders. What would you like to do?","Galiu padėti atkurti paskyrą, pasirinkti paslaugą, su mokėjimu arba užsakymo būsena. Ko reikia?"));
  if (/\brank|\bboost|premier|competitive|wingman/.test(q)) context.service = undefined;
  if (/valoran/.test(q) && context.game !== "valorant") Object.assign(context,{game:"valorant",boostService:"rank",from:undefined,to:undefined,fromRating:undefined,toRating:undefined});
  if (/cs2|counter.?strike|cese/.test(q) && context.game !== "cs2") Object.assign(context,{game:"cs2",boostService:"rank",from:undefined,to:undefined,fromRating:undefined,toRating:undefined});
  if(context.game === "cs2") {
    if(/competitive/.test(q)) context.boostService = "map";
    if(/wingman/.test(q)) context.boostService = "wingman";
    if(/premier/.test(q)) context.boostService = "rank";
  }
  if (/forgot.*(email|e-mail)|pamirs.*(past|email)/.test(q)) return make(text(
    "Check saved logins in your browser or password manager. If you still cannot find your account email, contact support for an ownership review. Share only information requested in your private ticket. Never send passwords or verification codes.",
    "Patikrink išsaugotus prisijungimus naršyklėje arba slaptažodžių tvarkyklėje. Jei paskyros el. pašto nerandi, kreipkis į komandą dėl nuosavybės patikros. Slaptažodžių ir patvirtinimo kodų nesiųsk."));
  if (/password|slaptazod/.test(q)) return make(text(
    "Use your account email to request a password reset link. Check your spam folder too. Never share your password or reset link here.",
    "Įvesk paskyros el. paštą atkūrimo formoje ir gauk slaptažodžio atkūrimo nuorodą. Patikrink ir šlamšto aplanką. Slaptažodžio ar atkūrimo nuorodos čia nesiųsk."),
    [{label:text("Reset password","Atkurti slaptažodį"),href:"/auth?mode=recovery"},support]);
  if (/refund|charged|charge|payment|paid|mokejim|apmokej|sumokej|pinig|kortel/.test(q)) return make(text(
    "If you were charged but no order appeared, check My orders and the browser where you checked out as a guest. Contact support with your order reference and payment time. For a failed payment, check the checkout message before retrying. Do not send card details or security codes.",
    "Jei pinigai nuskaičiuoti, o užsakymo nematai, patikrink savo užsakymus arba naršyklę, kurioje pirkai kaip svečias. Komandai pateik užsakymo numerį ir mokėjimo laiką. Jei mokėjimas nepavyko, prieš kartodamas patikrink apmokėjimo klaidą. Kortelės duomenų ir saugos kodų nesiųsk."),
    [{label:text("My orders","Mano užsakymai"),href:"/dashboard"},support]);
  if (/order.*(status|progress|where)|my orders|uzsakym.*(busen|progres|kur)|where.*order|mano uzsakym|\beta\b/.test(q)) {
    const {data:{user},error:authError} = await supabase.auth.getUser();
    if(authError || !user || user.is_anonymous) return make(text(
      "Sign in to see your own orders. If you purchased as a guest, return to your original checkout browser or contact support.",
      "Prisijunk, kad matytum savo užsakymus. Jei pirkai kaip svečias, grįžk į pradinę apmokėjimo naršyklę arba kreipkis į komandą."),
      [{label:text("Sign in","Prisijungti"),href:"/auth"},support]);
    const {data,error} = await supabase.from("orders").select("id,game,status,progress_pct,eta_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(3);
    if(error) return make(text("Your orders could not be loaded. Open your dashboard or contact support.","Nepavyko įkelti užsakymų. Atidaryk paskyrą arba kreipkis į komandą."),[{label:text("My orders","Mano užsakymai"),href:"/dashboard"},support],true);
    if(!data?.length) return make(text("No orders were found for your signed-in account.","Prisijungusioje paskyroje užsakymų nerasta."),[{label:text("My orders","Mano užsakymai"),href:"/dashboard"},support],true);
    const statuses:Record<string,string> = lt ? {pending:"Laukia mokėjimo",paid:"Apmokėtas, eilėje",in_progress:"Vykdomas",completed:"Užbaigtas",cancelled:"Atšauktas",refunded:"Grąžintas"} : {pending:"Pending payment",paid:"Paid, queued",in_progress:"In progress",completed:"Completed",cancelled:"Cancelled",refunded:"Refunded"};
    return make(data.map(o=>o.game.toUpperCase()+" · "+(statuses[o.status]||o.status)+" · "+(o.progress_pct??0)+"%").join("\n"),
      [...data.map(o=>({label:text("Open order","Atidaryti užsakymą")+" #"+o.id.slice(0,8),href:"/orders/"+o.id})),support],true);
  }
  if (/support|human|person|komand|pagalb|email|el\. past/.test(q)) return make(text(
    "Open a support ticket. You can review your conversation before sending it to the team. Leave an email where staff can reach you.",
    "Sukurk pagalbos bilietą. Prieš siųsdamas komandai galėsi peržiūrėti pokalbį. Palik el. paštą, kuriuo darbuotojai galės su tavimi susisiekti."));
  if (/coach|trener|aim|faceit|leveling|lygi/.test(q)) {
    context.service = /faceit/.test(q) ? "FACEIT coaching" : /leveling|lygi/.test(q) ? "Account leveling" : "Online coaching";
    if(!context.game) return make(text("Which game would you like help with?","Kuriam žaidimui reikia pagalbos?"),[{label:"Valorant",question:"Valorant"},{label:"CS2",question:"CS2"}]);
  }
  if (context.service === "FACEIT coaching" && context.game === "valorant") return make(text("FACEIT coaching is available for CS2. Choose CS2 to continue.","FACEIT coaching skirtas CS2. Pasirink CS2, kad galėtum tęsti."),[{label:"CS2",question:"CS2"},support]);
  if (context.game && (context.service==="Online coaching"||context.service==="FACEIT coaching") && /coach|trener|aim|faceit|valoran|cs2|counter|cese|continue|tesk/.test(q)) return make(text(
    "Choose a focus and a session package to see your total.","Pasirink temą ir užsiėmimų paketą, kad matytum kainą."),
    [{label:text("Build my plan","Sudaryti planą"),href:"/coaching?service="+(context.service==="FACEIT coaching"?"faceit":"coaching")+"#coaching-packages"},support]);
  if (context.service==="Account leveling" && context.game && /leveling|lygi|valoran|cs2|counter|cese|continue|tesk/.test(q)) return make(text(
    "Set your current and target levels to see your price.", "Pasirink dabartinį ir norimą lygį, kad matytum kainą."),
    [{label:text("Calculate price","Skaičiuoti kainą"),href:"/account-leveling?game="+context.game},support]);
  if (context.service && context.game && /coach|trener|aim|faceit|leveling|lygi|valoran|cs2|counter|cese|continue|tesk/.test(q)) return make(text(
    "Tell the team your goal, current rank or level, region and preferred times. Staff will confirm the plan and price before payment.",
    "Aprašyk tikslą, dabartinį ranką arba lygį, regioną ir tinkamą laiką. Komanda patvirtins planą ir kainą prieš mokėjimą."),
    [{label:text("Plan my service","Pateikti užklausą"),href:"/request?"+new URLSearchParams({game:context.game==="cs2"?"Counter-Strike 2":"Valorant",topic:context.service})},support]);
  if (/boost|rank|premier|competitive|wingman|valor|cs2|counter|nuo|iki|calculator|quote|price|kaina|continue|tesk|\d/.test(q)) {
    if(!context.game) return make(text("Choose your game to build a quote.","Pasirink žaidimą kainai apskaičiuoti."),[{label:"Valorant",question:"Valorant"},{label:"CS2",question:"CS2"}]);
    const options = new URLSearchParams({game:context.game,service:context.boostService || "rank"});
    if(context.game==="valorant") {
      const matches=[...q.matchAll(/(iron|bronze|silver|gold|platinum|diamond|ascendant|immortal)\s*([123])/g)];
      for(const [index,match] of matches.slice(0,2).entries()){
        const rank=VALORANT_RANKS.findIndex(r=>r.id===match[1]+"-"+match[2]);
        const key = matches.length === 1 && context.from !== undefined ? "to" : index === 0 ? "from" : "to";
        if(rank>=0)context[key]=rank;
      }
      if(context.from!==undefined)options.set("from",String(context.from));
      if(context.to!==undefined)options.set("to",String(context.to));
      if(context.from !== undefined && context.to !== undefined && context.to <= context.from) {
        context.to = undefined;
        return make(text("Choose a target rank higher than your current rank.","Pasirink norimą ranką aukštesnį už dabartinį."));
      }
    }else{
      const numbers=q.match(/\b\d{3,5}\b/g)?.map(Number);
      if(numbers?.length===2 && numbers[0]>=100 && numbers[1]>numbers[0] && numbers[1]<=40000) [context.fromRating,context.toRating]=numbers;
      if(context.fromRating!==undefined)options.set("fromRating",String(context.fromRating));
      if(context.toRating!==undefined)options.set("toRating",String(context.toRating));
      if(/competitive/.test(q))options.set("service","map");
      if(/wingman/.test(q))options.set("service","wingman");
    }
    return make(text(
      "Open the calculator for a current quote. You can tell me your current and target rank (for example Gold 1 to Diamond 1), or your Premier ratings (5000 to 10000), to fill it in.",
      "Atidaryk skaičiuoklę dabartinei kainai. Parašyk esamą ir norimą ranką (pvz. Gold 1 iki Diamond 1) arba Premier reitingus (5000 iki 10000), ir juos įrašysiu."),
      [{label:text("Build my boost","Atidaryti skaičiuoklę"),href:"/configure?"+options},support]);
  }
  return null;
}

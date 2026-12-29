import { alerts } from "./dicts/alerts";
import { room } from "./dicts/room";
import { workspace } from "./dicts/workspace";
import {coachingPage} from './dicts/coachingPage';
import { actions } from "./dicts/actions";
import { detail } from "./dicts/detail";
import { access } from "./dicts/access";
import { proof } from "./dicts/proof";
import { brief } from "./dicts/brief";
import { perks } from "./dicts/perks";
import { orderGuide } from "./dicts/orderGuide";
import { journey } from "./dicts/journey";
import type { LanguageCode } from "./config";
import type { DictNode, LangMap } from "./dicts/types";
import { core } from "./dicts/core";
import { marketing } from "./dicts/marketing";
import { pages } from "./dicts/pages";
import { account } from "./dicts/account";
import { experience } from "./dicts/experience";
import { training } from "./dicts/training";
import { checkout } from "./dicts/checkout";
import { finish } from "./dicts/finish";
import { authFlow } from "./dicts/authFlow";
import { supportFlow } from "./dicts/supportFlow";
import { orderFlow } from "./dicts/orderFlow";
import { orderTools } from "./dicts/orderTools";
import { tips } from "./dicts/tips";
import { accountSettings } from "./dicts/accountSettings";
import { fileFlow } from "./dicts/fileFlow";
import { coachingPreview } from "./dicts/coachingPreview";
import { inboxTools } from "./dicts/inboxTools";
import { polish } from "./dicts/polish";
import { workflow } from './dicts/workflow';
import {bundleOffers} from './dicts/bundleOffers';
import {checkoutContinuity} from './dicts/checkoutContinuity';
import {checkoutFeedback} from './dicts/checkoutFeedback';

/**
 * The dictionary is split into slices per area of the site so translations stay
 * maintainable. Add new copy to the matching slice in `src/i18n/dicts/` and
 * always provide en/fr/de/es together so every language stays in sync.
 */
import {receiptDesign} from "./dicts/receiptDesign";
import {boostControls} from "./dicts/boostControls";
import {boostSummary} from "./dicts/boostSummary";
import {checkoutLabels} from "./dicts/checkoutLabels";
import {rankPicker} from "./dicts/rankPicker";
import {productFlow} from "./dicts/productFlow";

import {leveling} from "./dicts/leveling";
import {market} from "./dicts/market";
import {purchase} from "./dicts/purchase";
import { moderation } from "./dicts/moderation";
import { studio } from "./dicts/studio";
import { boosterAlerts } from "./dicts/boosterAlerts";
import { ratings } from "./dicts/ratings";
import { payouts } from "./dicts/payouts";
import { completion } from "./dicts/completion";

const SLICES: LangMap[] = [ratings,payouts,completion,boosterAlerts,alerts,room,studio,moderation,workspace,purchase,leveling,market,coachingPage,core, marketing, pages, account, checkout, training, experience, finish, authFlow, supportFlow, orderFlow, orderTools, tips, accountSettings, fileFlow, coachingPreview,inboxTools,polish,workflow,bundleOffers,checkoutContinuity,checkoutFeedback,receiptDesign,productFlow,rankPicker,boostControls,boostSummary,checkoutLabels,journey,orderGuide,perks,brief,proof,access,detail,actions];

function deepMerge(target: DictNode, source: DictNode): DictNode {
  for (const [k, v] of Object.entries(source)) {
    if (v && typeof v === "object") {
      const existing = target[k];
      target[k] = deepMerge(
        existing && typeof existing === "object" ? (existing as DictNode) : {},
        v as DictNode,
      );
    } else {
      target[k] = v;
    }
  }
  return target;
}

function build(lang: LanguageCode): DictNode {
  return SLICES.reduce<DictNode>((acc, slice) => deepMerge(acc, slice[lang] ?? {}), {});
}

export const TRANSLATIONS: Record<LanguageCode, DictNode> = {
  en: build("en"),
  fr: build("fr"),
  de: build("de"),
  es: build("es"),
};

export type TranslationKey = string; // dot-path; runtime-checked
export type Translations = DictNode;

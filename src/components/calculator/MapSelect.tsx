import { useId } from "react";
import { Map as MapIcon } from '@/components/icons/ClutchIcon';
import { CS2_MAPS } from "@/data/pricing";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import "./boost-controls.css";

/** Competitive maps from the same supported list used by server validation. */
export function MapSelect({value,onChange,label,id,compact=false}:{value:string;onChange:(value:string)=>void;label:string;id?:string;compact?:boolean}){
  const uid=useId(),controlId=id||uid;
  return <div className={`boost-map-select ${compact?"is-compact":""}`}><Label htmlFor={controlId} className={compact?"sr-only":"boost-control-label"}>{label}</Label>
    <Select value={CS2_MAPS.some(map=>map.id===value)?value:CS2_MAPS[0].id} onValueChange={onChange}>
      <SelectTrigger id={controlId} className="boost-select-trigger"><span className="flex items-center gap-2"><MapIcon size={16} aria-hidden="true"/><SelectValue/></span></SelectTrigger>
      <SelectContent className="boost-select-content" position="popper">{CS2_MAPS.map(map=><SelectItem key={map.id} value={map.id} className="boost-select-item">{map.name}</SelectItem>)}</SelectContent>
    </Select>
  </div>;
}

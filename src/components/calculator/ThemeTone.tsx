import type {ReactNode} from 'react';
import type {GameId} from '@/data/pricing';
import './product-motion.css';

/** Two static theme paints cross-fade using opacity; neither changes layout. */
export function ThemeTone({game,children,className=''}:{game:GameId;children:ReactNode;className?:string}){
 return <span className={`product-tone ${className}`} data-tone={game}><span data-paint-game="valorant">{children}</span><span data-paint-game="cs2" aria-hidden="true">{children}</span></span>;
}
export function ThemeSurface({game}:{game:GameId}){
 return <span className="product-tone-surface" data-tone={game} aria-hidden="true"><span data-paint-game="valorant"/><span data-paint-game="cs2"/></span>;
}

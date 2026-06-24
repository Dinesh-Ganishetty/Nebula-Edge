import { useEffect, useRef, useState } from "react";
import { createNebulaGame, type GameAPI, type WeaponType } from "./three-game";

type Phase = "menu" | "playing" | "gameover";

export default function App(){
  const mountRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<GameAPI|null>(null);
  const [phase, setPhase] = useState<Phase>("menu");
  const [hud, setHud] = useState({
    score:0, credits:0, combo:0, kills:0, sector:1, wave:0,
    health:120, maxHealth:120, shield:45, maxShield:45, energy:100, heat:0,
    weapon:"pulse" as WeaponType,
    dashCd:0, overdrive:0, boss:null as number|null
  });
  const [paused, setPaused] = useState(false);
  const [showHangar, setShowHangar] = useState(false);
  const [upg, setUpg] = useState({ hull:0, engines:0, shieldCap:0, weaponCore:0, drones:0 });

  useEffect(()=>{
    if(!mountRef.current) return;
    const g = createNebulaGame(mountRef.current, (s:any)=>{
      if(s.phase){ setPhase(s.phase); if(s.phase!=="playing") setPaused(false); }
      if(s.paused !== undefined) setPaused(!!s.paused);
      if(s.hud) setHud(s.hud);
    });
    gameRef.current = g;
    setUpg(g.getUpgrades() as any);
    return ()=> g.dispose();
  }, []);

  const bankCredits = parseInt(localStorage.getItem("nebula_credits")||"0",10) || hud.credits;
  const bestScore = parseInt(localStorage.getItem("nebula_hi")||"0",10);

  const launch = ()=>{
    gameRef.current?.startRun();
    setPhase("playing");
    setPaused(false);
  };

  const tryBuy = (id:string)=>{
    if(gameRef.current?.buyUpgrade(id)){
      setUpg(gameRef.current.getUpgrades() as any);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#04040f] text-zinc-100 font-[Inter,ui-sans-serif,system-ui]">
      {/* Three canvas */}
      <div ref={mountRef} className="absolute inset-0" style={{ cursor: phase==="playing" ? "none" : "default"}} />

      {/* CRT film grain overlay */}
      <div className="pointer-events-none absolute inset-0 opacity-[.07] mix-blend-screen"
        style={{ backgroundImage:
          `repeating-linear-gradient(0deg,rgba(255,255,255,.11) 0px,rgba(255,255,255,.11) 1px,transparent 1px,transparent 3px)` }}
      />
      <div className="pointer-events-none absolute inset-0"
        style={{
          background: "radial-gradient(1200px 700px at 50% 42%, rgba(255,255,255,.03), transparent 62%), radial-gradient(1800px 1200px at 50% 120%, rgba(122,211,255,.045), transparent 55%)"
        }}
      />
      {/* vignette */}
      <div className="pointer-events-none absolute inset-0"
        style={{ boxShadow: "inset 0 0 220px rgba(0,0,0,0.8)"}}
      />

      {/* Top tactical HUD */}
      {phase==="playing" && (
        <div className="absolute top-0 left-0 right-0 z-20">
          <div className="flex items-start justify-between px-5 md:px-9 pt-[18px]">
            {/* left cluster */}
            <div className="flex gap-3">
              <div className="min-w-[168px] rounded-[16px] border border-cyan-300/35 bg-[rgba(6,12,26,.64)] backdrop-blur-xl shadow-[0_0_40px_rgba(34,211,238,.14)] px-4 py-[11px]">
                <div className="text-[10px] tracking-[0.24em] text-cyan-300/90">SCORE</div>
                <div className="text-[27px] leading-[1.1] font-[700] tracking-tight text-white" style={{fontFamily:"JetBrains Mono,ui-monospace,monospace"}}>
                  {hud.score.toLocaleString()}
                </div>
                {hud.combo>1 && (
                  <div className="text-[11px] text-amber-300/95 mt-0.5 font-[600]">×{hud.combo} KILL CHAIN</div>
                )}
              </div>
              <div className="rounded-[16px] border border-fuchsia-300/30 bg-[rgba(15,6,23,.60)] backdrop-blur-xl px-[15px] py-[11px]">
                <div className="text-[10px] tracking-[0.20em] text-fuchsia-300/90">SECTOR / WAVE</div>
                <div className="text-[17px] font-[700] text-white" style={{fontFamily:"JetBrains Mono,ui-monospace,monospace"}}>
                  {hud.sector}-{hud.wave.toString().padStart(2,"0")}
                </div>
                <div className="text-[11px] text-zinc-300/80 mt-[2px]">{hud.kills} ELIM</div>
              </div>
            </div>

            {/* center: objective pill */}
            <div className="hidden md:block">
              <div className="px-5 py-[9px] rounded-full border border-white/15 bg-black/42 backdrop-blur-xl text-[11.5px] tracking-[0.2em] text-cyan-200">
                NEBULA EDGE // VIPER-N7
              </div>
            </div>

            {/* right cluster */}
            <div className="text-right">
              <div className="inline-flex items-center gap-3 rounded-[14px] border border-amber-300/30 bg-[rgba(19,15,4,.62)] backdrop-blur-xl px-4 py-[10px]">
                <div className="text-[10px] text-amber-300 tracking-[0.18em]">CREDITS</div>
                <div className="text-[19px] font-[700] text-amber-200" style={{fontFamily:"JetBrains Mono,ui-monospace,monospace"}}>{hud.credits}</div>
              </div>
              <div className="text-[10px] text-zinc-400 mt-1 tracking-wider">BEST {bestScore.toLocaleString()}</div>
            </div>
          </div>
          {/* boss bar */}
          {hud.boss !== null && (
            <div className="flex justify-center mt-3">
              <div className="w-[620px] max-w-[92vw] rounded-[14px] border border-rose-400/45 bg-[rgba(24,3,8,.66)] backdrop-blur-xl px-4 py-[11px] shadow-[0_0_55px_rgba(255,56,111,.15)]">
                <div className="flex justify-between text-[11px] text-rose-200 tracking-widest mb-1">
                  <span>⚠ CAPITAL VESSEL</span>
                  <span>{Math.ceil(hud.boss)}</span>
                </div>
                <div className="h-[10px] rounded-full bg-black/50 border border-rose-400/30 overflow-hidden">
                  <div className="h-full rounded-full" style={{
                    width: `${Math.max(4, Math.min(100, (hud.boss/ (160 + hud.sector*22))*100 ))}%`,
                    background:"linear-gradient(90deg,#ff2d6d,#ff9f3a,#ffd86b)"
                  }} />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* bottom systems panel */}
      {phase==="playing" && (
        <div className="absolute bottom-0 left-0 right-0 z-20 px-4 md:px-8 pb-[18px]">
          <div className="flex items-end justify-between gap-4">
            {/* left weapon bar */}
            <div className="flex gap-[9px]">
              {([
                ["pulse","1","PUL"],
                ["scatter","2","SCT"],
                ["lance","3","LNC"],
                ["swarm","4","SWM"],
              ] as [WeaponType,string,string][]).map(([k,num,lab])=> (
                <button key={k}
                  onClick={()=>gameRef.current?.input.weapon(k)}
                  className={`w-[88px] rounded-[14px] border px-3 py-[10px] text-left transition-all ${hud.weapon===k ? "border-cyan-300 bg-cyan-300/12 shadow-[0_0_28px_rgba(56,189,248,.28)]" : "border-white/16 bg-black/43 hover:bg-black/60"}`}
                >
                  <div className="text-[10px] text-zinc-400">[{num}]</div>
                  <div className="text-[15px] font-[700] tracking-wider text-zinc-100">{lab}</div>
                  <div className="text-[10px] text-zinc-400">
                    {k==="pulse"?"twin blasters":k==="scatter"?"spread 5":k==="lance"?"pierce": "micro seek"}
                  </div>
                </button>
              ))}
            </div>

            {/* center systems strip */}
            <div className="flex-1 max-w-[760px] mx-2">
              <div className="rounded-[18px] border border-cyan-200/25 bg-[rgba(4,9,20,.71)] backdrop-blur-2xl px-5 py-[13px] shadow-[0_0_60px_rgba(22,171,231,.08)]">
                <div className="grid grid-cols-3 gap-5">
                  {/* hull */}
                  <div>
                    <div className="flex justify-between text-[11px] tracking-wider text-cyan-200/90 mb-1">
                      <span>HULL</span>
                      <span>{hud.health}/{hud.maxHealth}</span>
                    </div>
                    <div className="h-[11px] rounded-full bg-black/70 border border-cyan-900/70 overflow-hidden">
                      <div className="h-full" style={{
                        width:`${(hud.health/hud.maxHealth)*100}%`,
                        background:"linear-gradient(90deg,#1fc9ff,#89fbff)"
                      }} />
                    </div>
                  </div>
                  {/* shield */}
                  <div>
                    <div className="flex justify-between text-[11px] tracking-wider text-sky-200/90 mb-1">
                      <span>SHIELD</span>
                      <span>{hud.shield}/{hud.maxShield}</span>
                    </div>
                    <div className="h-[11px] rounded-full bg-black/70 border border-sky-900/70 overflow-hidden">
                      <div className="h-full" style={{
                        width: `${(hud.shield/Math.max(1,hud.maxShield))*100}%`,
                        background:"linear-gradient(90deg,#5b7bff,#6ee7ff)"
                      }}/>
                    </div>
                  </div>
                  {/* energy */}
                  <div>
                    <div className="flex justify-between text-[11px] tracking-wider text-amber-200/90 mb-1">
                      <span>REACTOR</span>
                      <span>{hud.energy}%</span>
                    </div>
                    <div className="h-[11px] rounded-full bg-black/70 border border-amber-900/70 overflow-hidden">
                      <div className="h-full" style={{
                        width:`${hud.energy}%`,
                        background: hud.overdrive>0 ? "linear-gradient(90deg,#ff66cb,#ffd66b)" : "linear-gradient(90deg,#ffb13b,#ffe07b)"
                      }} />
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-[10px] text-[11px] text-zinc-300/90">
                  <div className="flex gap-5">
                    <span>HEAT <b className={hud.heat>78?"text-rose-300":"text-cyan-200"}> {hud.heat}%</b></span>
                    <span>DASH <b className={hud.dashCd>0.05?"text-zinc-400":"text-emerald-300"}>{hud.dashCd>0.05?"COOLDOWN":"READY"}</b></span>
                    {hud.overdrive>0 && <span className="text-fuchsia-300 font-[700] tracking-wider">OVERDRIVE {hud.overdrive.toFixed(1)}s</span>}
                  </div>
                  <div className="text-zinc-400">MOUSE aim • SPACE/LMB fire • SHIFT dash • Q/E barrel roll</div>
                </div>
              </div>
            </div>

            {/* right mini-status */}
            <div className="w-[204px] text-right hidden lg:block">
              <div className="rounded-[14px] border border-white/14 bg-black/53 px-4 py-[11px]">
                <div className="text-[10px] text-zinc-400 tracking-wider">THREAT</div>
                <div className="text-[16px] font-[700]">
                  {hud.boss!==null ? <span className="text-rose-300">BOSS ENGAGED</span> : `T-${Math.min(9, 2 + hud.sector)} HIGH`}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MENU */}
      {phase==="menu" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center">
          <div className="text-center px-6 max-w-[1100px]">
            <div className="mb-3 text-[12px] tracking-[0.46em] text-cyan-200/85">DEEP SPACE ARCADE • THREE.JS</div>
            <h1 className="text-[84px] md:text-[128px] leading-[0.84] font-[900] tracking-[-0.03em]" style={{
              background: "linear-gradient(180deg,#eaffff 0%, #8efaff 18%, #3cbfff 42%, #7d6cff 73%, #ff53a9 100%)",
              WebkitBackgroundClip:"text",
              WebkitTextFillColor:"transparent",
              textShadow:"0 0 36px rgba(106,244,255,.15)"
            }}>
              NEBULA<br/>EDGE
            </h1>
            <div className="text-[16px] md:text-[18px] text-cyan-100/90 mt-3 tracking-[0.16em]">
              VIPER-N7 • CINEMATIC 3D DOGFIGHT
            </div>

            <div className="mt-8 grid md:grid-cols-3 gap-4 text-left max-w-[980px] mx-auto">
              <div className="rounded-2xl border border-cyan-300/25 bg-[rgba(5,10,20,.62)] backdrop-blur-xl p-4">
                <div className="text-cyan-300 text-[11px] tracking-widest mb-1">SPACE COMBAT</div>
                <ul className="text-[13.5px] text-zinc-200/95 space-y-[6px] leading-snug">
                  <li>• 4 enemy archetypes + 2 capital bosses</li>
                  <li>• 4 weapons: Pulse • Scatter • Lance • Swarm</li>
                  <li>• Dash, barrel-roll i-frames, overdrive</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-fuchsia-300/22 bg-[rgba(16,6,20,.60)] backdrop-blur-xl p-4">
                <div className="text-fuchsia-300 text-[11px] tracking-widest mb-1">WORLD</div>
                <ul className="text-[13.5px] text-zinc-200/95 space-y-[6px] leading-snug">
                  <li>• Planets, jump ring, parallax star layers</li>
                  <li>• Fracturing asteroids & pickup economy</li>
                  <li>• Kill-chain combo, persistent credits</li>
                </ul>
              </div>
              <div className="rounded-2xl border border-amber-300/22 bg-[rgba(18,14,4,.60)] backdrop-blur-xl p-4">
                <div className="text-amber-300 text-[11px] tracking-widest mb-1">HANGAR</div>
                <ul className="text-[13.5px] text-zinc-200/95 space-y-[6px] leading-snug">
                  <li>• Hull • Engines • Shield • Weapon Core</li>
                  <li>• Credits bank saves between runs</li>
                  <li>• High score, sector escalation</li>
                </ul>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <button onClick={launch}
                className="px-[36px] py-[17px] rounded-[16px] text-[20px] font-[800] tracking-wider text-[#02131a] cursor-pointer"
                style={{
                  background:"linear-gradient(180deg,#a9ffff,#49d8ff 45%, #2a9fff 100%)",
                  boxShadow:"0 0 55px rgba(78,220,255,.45), inset 0 -2px 10px rgba(0,0,0,.18)"
                }}
              >
                ▶ SORTIE
              </button>
              <button onClick={()=>setShowHangar(!showHangar)}
                className="px-[26px] py-[15px] rounded-[14px] text-[15px] font-[700] border border-white/22 bg-black/40 hover:bg-black/60 text-white cursor-pointer"
              >
                HANGAR / UPGRADES
              </button>
            </div>

            <div className="mt-4 text-[13px] text-zinc-300">
              CREDITS BANK: <b className="text-amber-300">{bankCredits}</b> &nbsp;•&nbsp; BEST SCORE: <b className="text-cyan-200">{bestScore.toLocaleString()}</b>
            </div>
            <div className="mt-2 text-[12.5px] text-zinc-400">
              Mouse to steer • LMB/SPACE fire • 1–4 weapons • SHIFT dash • Q/E barrel roll • P pause
            </div>

            {showHangar && (
              <div className="mt-7 max-w-[990px] mx-auto rounded-[22px] border border-cyan-200/24 bg-[rgba(3,8,19,.78)] backdrop-blur-2xl p-5 text-left shadow-[0_10px_60px_rgba(0,0,0,.55)]">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-[15px] tracking-widest text-cyan-200">VIPER-N7 — UPGRADE BAY</div>
                  <div className="text-[14px] text-amber-200">Bank: {bankCredits} cr</div>
                </div>
                <div className="grid md:grid-cols-5 gap-3">
                  {[
                    ["hull","REINFORCED HULL","+24 HP per", "Keeps you alive longer"],
                    ["engines","VECTOR THRUST","+agility / dash CD", "Faster steering"],
                    ["shieldCap","HARD SHIELD","+18 cap / regen", "Bubbles absorb shots"],
                    ["weaponCore","REACTOR CORE","+19% damage/heat", "All weapons hit harder"],
                    ["drones","AUX DRONES","(visual tier)", "Style points"],
                  ].map(([id, name, stat, desc])=>{
                    const lvl = (upg as any)[id] ?? 0;
                    const price = (id==="hull"?65:id==="engines"?72:id==="shieldCap"?60:id==="weaponCore"?84:120) * (1+lvl);
                    const can = bankCredits >= price && lvl < 6;
                    return (
                      <div key={id} className="rounded-xl border border-white/13 bg-black/36 p-[13px]">
                        <div className="text-[12px] text-zinc-300">{name}</div>
                        <div className="text-[11px] text-zinc-400">{stat}</div>
                        <div className="mt-2 text-[12px] text-zinc-200">{desc}</div>
                        <div className="mt-2 text-[12px] text-cyan-200">Mk {lvl} / 6</div>
                        <button onClick={()=>tryBuy(id)}
                          disabled={!can}
                          className={`mt-[10px] w-full rounded-lg px-3 py-[9px] text-[12.5px] font-[700] ${can ? "bg-amber-300 text-black hover:brightness-[1.04] cursor-pointer":"bg-zinc-800 text-zinc-500 cursor-not-allowed"}`}
                        >
                          {lvl>=6 ? "MAXED" : `BUY ${price} cr`}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 text-[12px] text-zinc-400">
                  Upgrades persist. Enter a run to see them applied. Credits earned in-flight are banked on death.
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pause */}
      {phase==="playing" && paused && (
        <div className="absolute inset-0 z-40 bg-black/65 backdrop-blur-[3px] flex items-center justify-center">
          <div className="text-center bg-[rgba(7,12,23,.72)] border border-cyan-300/24 rounded-[18px] px-10 py-8">
            <div className="text-4xl font-[800] text-cyan-200 mb-2">PAUSED</div>
            <div className="text-zinc-300 text-[13.5px] mb-5">P or Esc to resume • Mouse to look</div>
            <div className="flex gap-3 justify-center">
              <button onClick={()=>{ gameRef.current?.pause(false); setPaused(false); }}
                className="px-5 py-[10px] rounded-xl bg-cyan-400 text-black font-[700] cursor-pointer">RESUME</button>
              <button onClick={()=>{ setPhase("menu"); gameRef.current?.pause(true); }}
                className="px-5 py-[10px] rounded-xl border border-white/20 text-white cursor-pointer">ABORT SORTIE</button>
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {phase==="gameover" && (
        <div className="absolute inset-0 z-30 bg-[rgba(2,0,6,.7)] backdrop-blur-sm flex items-center justify-center">
          <div className="text-center px-6">
            <div className="text-[13px] tracking-[0.38em] text-rose-300 mb-2">VIPER-N7 LOST</div>
            <div className="text-[54px] md:text-[78px] font-[900] tracking-tight leading-[0.92]"
              style={{ background:"linear-gradient(180deg,#fff 0%, #ffd4e8 35%, #ff7b9d 80%)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent"}}
            >SIGNAL LOST</div>

            <div className="mt-6 mx-auto max-w-[760px] grid md:grid-cols-4 gap-3 text-left">
              {[
                ["FINAL SCORE", hud.score.toLocaleString()],
                ["CREDITS EARNED", String(hud.credits)],
                ["KILLS", String(hud.kills)],
                ["SECTOR", `S${hud.sector}-W${hud.wave}`],
              ].map(([k,v])=>(
                <div key={k as string} className="rounded-xl border border-white/14 bg-black/45 px-4 py-3">
                  <div className="text-[10.5px] tracking-widest text-zinc-400">{k}</div>
                  <div className="text-[22px] font-[800] text-white">{v}</div>
                </div>
              ))}
            </div>

            <div className="mt-7 flex justify-center gap-4">
              <button onClick={launch}
                className="px-8 py-[14px] rounded-[14px] bg-cyan-400 text-black font-[800] text-[17px] cursor-pointer shadow-[0_0_36px_rgba(56,189,248,.35)]">↻ REDEPLOY</button>
              <button onClick={()=>setPhase("menu")}
                className="px-7 py-[14px] rounded-[14px] border border-white/20 bg-black/40 text-white font-[700] cursor-pointer">RETURN TO DOCK</button>
            </div>

            <div className="mt-4 text-[12.5px] text-zinc-400">Credits banked • upgrades available in HANGAR</div>
          </div>
        </div>
      )}

      {/* subtle UI accents */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800;900&family=JetBrains+Mono:wght@600;700&display=swap');
        html, body, #root { height:100%; background:#04040f; }
        * { font-family: Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; }
      `}</style>
    </div>
  );
}

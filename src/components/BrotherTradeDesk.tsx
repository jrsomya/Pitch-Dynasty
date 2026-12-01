import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Lock, Send, X } from 'lucide-react';
import { MAX_FIRST_TEAM_SLOTS } from '../data/generator';
import { Club, TradeOffer } from '../types/game';
import { soundEngine } from '../utils/audio';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatar } from './PlayerAvatar';

interface BrotherTradeDeskProps {
  activeClub: Club;
  rivalBrothers: Club[];
  tradeOffers: TradeOffer[];
  viewerClubIds?: Set<string>;
  onSendOffer: (
    toClubId: string,
    offeredPlayerIds: string[],
    offeredCash: number,
    requestedPlayerIds: string[],
    requestedCash: number,
    note: string
  ) => void;
  onRespondOffer: (offerId: string, accept: boolean) => void;
}

export const BrotherTradeDesk: React.FC<BrotherTradeDeskProps> = ({
  activeClub,
  rivalBrothers,
  tradeOffers,
  viewerClubIds,
  onSendOffer,
  onRespondOffer,
}) => {
  const [selectedRivalId, setSelectedRivalId] = useState<string>(rivalBrothers[0]?.id ?? '');
  const brotherClub = useMemo(
    () => rivalBrothers.find((c) => c.id === selectedRivalId) ?? rivalBrothers[0],
    [rivalBrothers, selectedRivalId]
  );

  const [offeredIds, setOfferedIds] = useState<string[]>([]);
  const [requestedIds, setRequestedIds] = useState<string[]>([]);
  const [offeredCash, setOfferedCash] = useState<number>(0);
  const [requestedCash, setRequestedCash] = useState<number>(0);
  const [note, setNote] = useState('');

  if (!brotherClub) return null;

  const canSeeRivalInternals = !viewerClubIds || viewerClubIds.has(brotherClub.id);

  const incomingOffers = tradeOffers.filter(
    (t) => t.toClubId === activeClub.id && t.status === 'PENDING'
  );
  const outgoingOffers = tradeOffers.filter(
    (t) => t.fromClubId === activeClub.id && t.status === 'PENDING'
  );

  const toggleId = (id: string, list: string[], setList: (v: string[]) => void) => {
    soundEngine.playClick();
    if (list.includes(id)) {
      setList(list.filter((x) => x !== id));
    } else if (list.length < 3) {
      setList([...list, id]);
    }
  };

  const myPostSquad = activeClub.squad.length - offeredIds.length + requestedIds.length;
  const broPostSquad = brotherClub.squad.length - requestedIds.length + offeredIds.length;

  const canSend =
    (offeredIds.length > 0 || offeredCash > 0) &&
    (requestedIds.length > 0 || requestedCash > 0) &&
    activeClub.budget >= offeredCash &&
    myPostSquad >= 13 &&
    myPostSquad <= MAX_FIRST_TEAM_SLOTS &&
    broPostSquad >= 13 &&
    broPostSquad <= MAX_FIRST_TEAM_SLOTS;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    soundEngine.playDealSigned();
    onSendOffer(
      brotherClub.id,
      offeredIds,
      offeredCash,
      requestedIds,
      requestedCash,
      note.trim()
    );
    setOfferedIds([]);
    setRequestedIds([]);
    setOfferedCash(0);
    setRequestedCash(0);
    setNote('');
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Rival Brother Selector (Brother 1 / 2 / 3) */}
      {rivalBrothers.length > 1 && (
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-slate-300">
            Select Trade Partner ({rivalBrothers.length} Rival Brothers):
          </span>
          <div className="flex flex-wrap gap-2">
            {rivalBrothers.map((rb) => (
              <button
                key={rb.id}
                type="button"
                onClick={() => {
                  setSelectedRivalId(rb.id);
                  setRequestedIds([]);
                }}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer border ${
                  rb.id === brotherClub.id
                    ? 'bg-amber-400/15 border-amber-400 text-white'
                    : 'bg-[#0B1117] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <ClubCrest
                  crestId={rb.crestId}
                  crestImageUrl={rb.crestImageUrl}
                  primaryColor={rb.primaryColor}
                  secondaryColor={rb.secondaryColor}
                  size={20}
                />
                <span>
                  {rb.name} ({rb.ownerName})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Incoming Proposals from Brothers */}
      {incomingOffers.length > 0 && (
        <div className="rounded-xl bg-[#162332] border border-amber-400/35 p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-amber-300">
              Incoming Trade Offers
            </h3>
            <span className="text-xs text-slate-400">
              {incomingOffers.length} Pending Decision
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {incomingOffers.map((offer) => {
              const senderClub = rivalBrothers.find((c) => c.id === offer.fromClubId) ?? brotherClub;
              const offeredPlayers = offer.offeredPlayerIds
                .map((id) => senderClub.squad.find((p) => p.id === id))
                .filter(Boolean);
              const requestedPlayers = offer.requestedPlayerIds
                .map((id) => activeClub.squad.find((p) => p.id === id))
                .filter(Boolean);

              const validCash = activeClub.budget >= offer.requestedCash;

              return (
                <div
                  key={offer.id}
                  className="rounded-lg bg-[#0B1117] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1.5 text-sm">
                    <p className="text-xs font-mono text-amber-300">
                      From {senderClub.name} ({senderClub.ownerName})
                    </p>
                    <p className="text-slate-200">
                      <span className="font-semibold text-emerald-400">You Receive:</span>{' '}
                      {offeredPlayers.map((p) => `${p!.name} (${p!.position})`).join(', ') || 'No players'}
                      {offer.offeredCash > 0 ? ` + $${offer.offeredCash.toFixed(1)}M` : ''}
                    </p>
                    <p className="text-slate-200">
                      <span className="font-semibold text-rose-400">You Send:</span>{' '}
                      {requestedPlayers.map((p) => `${p!.name} (${p!.ovr} ${p!.position})`).join(', ') || 'No players'}
                      {offer.requestedCash > 0 ? ` + $${offer.requestedCash.toFixed(1)}M` : ''}
                    </p>
                    {offer.note && (
                      <p className="text-xs text-slate-400 italic">"{offer.note}"</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!validCash}
                      onClick={() => onRespondOffer(offer.id, true)}
                      className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap ${
                        validCash
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                          : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept Deal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondOffer(offer.id, false)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A2634] hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Outgoing Offers Status */}
      {outgoingOffers.length > 0 && (
        <div className="rounded-xl bg-[#131D28] border border-white/8 px-4 py-3 text-xs text-slate-300 flex items-center justify-between">
          <span>
            You have {outgoingOffers.length} pending trade offer(s) waiting for rival approval.
          </span>
        </div>
      )}

      {/* Trade Proposal Builder */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ClubCrest
              crestId={activeClub.crestId}
              crestImageUrl={activeClub.crestImageUrl}
              primaryColor={activeClub.primaryColor}
              secondaryColor={activeClub.secondaryColor}
              shortCode={activeClub.shortCode}
              size={40}
            />
            <ArrowLeftRight className="w-5 h-5 text-slate-400" />
            <ClubCrest
              crestId={brotherClub.crestId}
              crestImageUrl={brotherClub.crestImageUrl}
              primaryColor={brotherClub.primaryColor}
              secondaryColor={brotherClub.secondaryColor}
              shortCode={brotherClub.shortCode}
              size={40}
            />
            <div className="ml-1">
              <h3 className="font-display text-2xl font-bold text-white">
                Brother-to-Brother Trade Table
              </h3>
              <p className="text-xs text-slate-400">
                Swap players with $0 cash or add cash · Squad limits: 13–{MAX_FIRST_TEAM_SLOTS} players.
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={!canSend}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
              canSend
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Propose Trade to {brotherClub.ownerName}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Your Offer */}
          <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/8 pb-3">
              <div>
                <p className="text-xs text-slate-400">Sending from {activeClub.name}</p>
                <p className="font-mono tabular-nums text-sm font-bold text-white">
                  {offeredIds.length} Players · ${offeredCash.toFixed(1)}M Cash
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Add Cash ($M):</span>
                <input
                  type="number"
                  min={0}
                  max={Math.floor(activeClub.budget)}
                  step={0.5}
                  value={offeredCash}
                  onChange={(e) => setOfferedCash(Math.max(0, Number(e.target.value)))}
                  className="w-20 px-2.5 py-1.5 rounded bg-[#0B1117] border border-white/10 font-mono tabular-nums text-white text-right"
                />
              </label>
            </div>

            <div className="divide-y divide-white/6 max-h-[380px] overflow-y-auto">
              {[...activeClub.squad]
                .sort((a, b) => b.ovr - a.ovr)
                .map((p) => {
                  const selected = offeredIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      onClick={() => toggleId(p.id, offeredIds, setOfferedIds)}
                      className={`px-3 py-2.5 flex items-center justify-between gap-3 cursor-pointer rounded-md transition-colors ${
                        selected ? 'bg-emerald-500/15' : 'hover:bg-white/4'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          id={p.id}
                          name={p.name}
                          position={p.position}
                          age={p.age}
                          isYouthGraduate={p.isYouthGraduate}
                          ovr={p.ovr}
                          accentColor={activeClub.primaryColor}
                          size={34}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{p.name}</p>
                          <p className="text-xs text-slate-400 tabular-nums">
                            {p.position} · Age {p.age} · Pot {p.potential} · Val ${p.value.toFixed(1)}M
                          </p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-emerald-400">
                        {p.ovr}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>

          {/* Right: Request from Rival Brother (Privacy-Safe) */}
          <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/8 pb-3">
              <div>
                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <span>Requesting from {brotherClub.name}</span>
                  {!canSeeRivalInternals && (
                    <span className="text-amber-400 flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Private OVRs Hidden
                    </span>
                  )}
                </p>
                <p className="font-mono tabular-nums text-sm font-bold text-white">
                  {requestedIds.length} Players · ${requestedCash.toFixed(1)}M Cash
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Ask Cash ($M):</span>
                <input
                  type="number"
                  min={0}
                  max={canSeeRivalInternals ? Math.floor(brotherClub.budget) : 50}
                  step={0.5}
                  value={requestedCash}
                  onChange={(e) => setRequestedCash(Math.max(0, Number(e.target.value)))}
                  className="w-20 px-2.5 py-1.5 rounded bg-[#0B1117] border border-white/10 font-mono tabular-nums text-white text-right"
                />
              </label>
            </div>

            <div className="divide-y divide-white/6 max-h-[380px] overflow-y-auto">
              {[...brotherClub.squad]
                .sort((a, b) => (canSeeRivalInternals ? b.ovr - a.ovr : b.goals - a.goals))
                .map((p) => {
                  const selected = requestedIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      onClick={() => toggleId(p.id, requestedIds, setRequestedIds)}
                      className={`px-3 py-2.5 flex items-center justify-between gap-3 cursor-pointer rounded-md transition-colors ${
                        selected ? 'bg-amber-400/15' : 'hover:bg-white/4'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar
                          id={p.id}
                          name={p.name}
                          position={p.position}
                          age={p.age}
                          accentColor={brotherClub.primaryColor}
                          size={34}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">{p.name}</p>
                          <p className="text-xs text-slate-400 tabular-nums">
                            {canSeeRivalInternals
                              ? `${p.position} · Age ${p.age} · Pot ${p.potential} · Val $${p.value.toFixed(1)}M`
                              : `${p.position} · ${p.goals}G ${p.assists}A (Season Public Stats)`}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-bold text-amber-400">
                        {canSeeRivalInternals ? p.ovr : p.position}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>

        <input
          type="text"
          maxLength={90}
          placeholder={`Add a negotiation pitch to ${brotherClub.ownerName} (optional)...`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="px-4 py-2.5 rounded-lg bg-[#131D28] border border-white/8 text-sm text-white focus:outline-none focus:border-emerald-500"
        />
      </form>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut, User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Share2,
  Shield,
  Smartphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { FORMATIONS } from '../data/generator';
import { FormationId } from '../types/game';
import { MultiplayerRoomDoc, RoomMemberDoc } from '../types/multiplayer';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  createMultiplayerRoom,
  fetchRoomForJoinOrReconnect,
  joinMultiplayerRoom,
  listMyMultiplayerRooms,
  startMultiplayerRoom,
  subscribeToRoom,
  subscribeToRoomMember,
  upsertUserProfile,
} from '../lib/firestoreSync';
import { soundEngine } from '../utils/audio';
import { ClubCrest } from './ClubCrest';
import { PWAInstallButton } from './PWAInstallButton';

interface MultiplayerLobbyProps {
  user: User | null;
  initialRoomCode?: string;
  onBack: () => void;
  onEnterActiveRoom: (roomCode: string, clubId: string) => void;
}

function formatLobbyError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : String(err || fallback);
  const lower = raw.toLowerCase();
  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return 'Firestore daily free-tier quota exceeded. Quota resets tomorrow — see the Spark plan column under Enterprise edition at https://firebase.google.com/pricing#cloud-firestore, or switch to Local Pass & Play from the title screen.';
  }
  if (lower.includes('client is offline')) {
    return 'Unable to reach Firestore right now (offline or quota backoff active). Check your connection, wait for tomorrow’s quota reset, or play Local Pass & Play.';
  }
  return raw || fallback;
}

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({
  user,
  initialRoomCode = '',
  onBack,
  onEnterActiveRoom,
}) => {
  const [mode, setMode] = useState<'HOME' | 'CREATE' | 'JOIN' | 'LOBBY'>(
    initialRoomCode ? 'JOIN' : 'HOME'
  );
  const [authBusy, setAuthBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Active room & live lobby listeners
  const [activeRoomCode, setActiveRoomCode] = useState<string>(initialRoomCode);
  const [liveRoom, setLiveRoom] = useState<MultiplayerRoomDoc | null>(null);
  const [liveMembers, setLiveMembers] = useState<Record<string, RoomMemberDoc>>({});
  const [myRooms, setMyRooms] = useState<MultiplayerRoomDoc[]>([]);

  // Create form state
  const [leagueName, setLeagueName] = useState('Brothers Premier League');
  const [totalClubs, setTotalClubs] = useState<4 | 6 | 8>(6);
  const [startingBudget, setStartingBudget] = useState(25);
  const [hostSlot, setHostSlot] = useState<1 | 2 | 3>(1);
  const [clubName, setClubName] = useState('Apex Rovers FC');
  const [shortCode, setShortCode] = useState('APR');
  const [stadiumName, setStadiumName] = useState('Apex Ground');
  const [formation, setFormation] = useState<FormationId>('4-3-3');

  // Join form state
  const [joinCodeInput, setJoinCodeInput] = useState(initialRoomCode);
  const [previewRoom, setPreviewRoom] = useState<MultiplayerRoomDoc | null>(null);
  const [joinSlot, setJoinSlot] = useState<1 | 2 | 3>(2);
  const [joinClubName, setJoinClubName] = useState('Crimson Kings FC');
  const [joinShortCode, setJoinShortCode] = useState('CRK');
  const [joinStadium, setJoinStadium] = useState('Crimson Kings Park');
  const [joinFormation, setJoinFormation] = useState<FormationId>('4-4-2');

  const applySlotPreset = (slot: 1 | 2 | 3, forJoin: boolean) => {
    const map = {
      1: { name: 'Apex Rovers FC', tag: 'APR', stadium: 'Apex Ground', form: '4-3-3' as FormationId },
      2: { name: 'Crimson Kings FC', tag: 'CRK', stadium: 'Crimson Kings Park', form: '4-4-2' as FormationId },
      3: { name: 'Rapid FC', tag: 'RPD', stadium: 'Rapid Crown Arena', form: '4-2-3-1' as FormationId },
    }[slot];
    if (forJoin) {
      setJoinSlot(slot);
      setJoinClubName(map.name);
      setJoinShortCode(map.tag);
      setJoinStadium(map.stadium);
      setJoinFormation(map.form);
    } else {
      setHostSlot(slot);
      setClubName(map.name);
      setShortCode(map.tag);
      setStadiumName(map.stadium);
      setFormation(map.form);
    }
  };

  // Sync user profile and list existing rooms for instant browser-refresh reconnect
  useEffect(() => {
    if (!user) {
      setMyRooms([]);
      return;
    }
    let cancelled = false;
    upsertUserProfile(user)
      .then(() => listMyMultiplayerRooms(user.uid))
      .then((rooms) => {
        if (!cancelled) setMyRooms(rooms);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMsg(formatLobbyError(err, 'Unable to sync your verified profile with Firestore.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // If invite link had a room code and user just signed in, look up the room
  useEffect(() => {
    if (!user || !initialRoomCode) return;
    const clean = initialRoomCode.trim().toUpperCase();
    setJoinCodeInput(clean);
    fetchRoomForJoinOrReconnect(clean)
      .then((room) => {
        if (!room) return;
        if (room.memberUids.includes(user.uid)) {
          const myClub = room.leagueData.publicClubs.find((c) => c.ownerUid === user.uid);
          if (room.status === 'ACTIVE' && myClub) {
            onEnterActiveRoom(room.roomCode, myClub.id);
          } else {
            setActiveRoomCode(room.roomCode);
            setMode('LOBBY');
          }
        } else {
          setPreviewRoom(room);
          const taken = room.leagueData.claimedSlots || [1];
          const firstOpen = ([1, 2, 3] as const).find((s) => !taken.includes(s)) ?? 2;
          applySlotPreset(firstOpen, true);
          setMode('JOIN');
        }
      })
      .catch((err) => setErrorMsg(formatLobbyError(err, 'Unable to check invite room.')));
  }, [user, initialRoomCode]);

  // Subscribe to live room document in LOBBY
  useEffect(() => {
    if (mode !== 'LOBBY' || !activeRoomCode || !user) return;
    const unsubRoom = subscribeToRoom(
      activeRoomCode,
      (room) => {
        setLiveRoom(room);
        if (room && room.status === 'ACTIVE') {
          const myClub = room.leagueData.publicClubs.find((c) => c.ownerUid === user.uid);
          if (myClub) {
            onEnterActiveRoom(room.roomCode, myClub.id);
          }
        }
      },
      (err) => {
        setErrorMsg(formatLobbyError(err, 'Unable to sync room in real time.'));
      }
    );
    return () => unsubRoom();
  }, [mode, activeRoomCode, user, onEnterActiveRoom]);

  // Subscribe to each joined member doc for live presence in LOBBY
  useEffect(() => {
    if (mode !== 'LOBBY' || !activeRoomCode || !liveRoom) return;
    const unsubs = liveRoom.memberUids.map((uid) =>
      subscribeToRoomMember(
        activeRoomCode,
        uid,
        (member) => {
          if (member) {
            setLiveMembers((prev) => ({ ...prev, [uid]: member }));
          }
        },
        (err) => {
          setErrorMsg(formatLobbyError(err, 'Unable to sync member presence.'));
        }
      )
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [mode, activeRoomCode, liveRoom?.memberUids.join(',')]);

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setAuthBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      if (!cred.user.uid || !cred.user.email) {
        throw new Error('Google Sign-In did not return a valid user profile and email.');
      }
      await upsertUserProfile(cred.user);
      soundEngine.playDealSigned();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed. Check popup blockers.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMsg('Please sign in with Google before creating a room.');
      return;
    }
    const trimmedTag = shortCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (trimmedTag.length < 2) {
      setErrorMsg('Club 3-letter tag must contain at least 2 letters or numbers.');
      return;
    }
    if (!clubName.trim()) {
      setErrorMsg('Enter a valid club name.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await upsertUserProfile(user);
      const displayName = user.displayName || user.email?.split('@')[0] || `Brother ${hostSlot}`;
      const res = await createMultiplayerRoom({
        user,
        config: {
          leagueName: leagueName.trim() || 'Brothers Premier League',
          seasonNumber: 1,
          totalClubs,
          startingBudget,
        },
        hostSlot,
        hostClubName: clubName.trim(),
        hostShortCode: trimmedTag.slice(0, 3),
        hostStadiumName: stadiumName.trim(),
        hostDisplayName: displayName,
        hostFormation: formation,
      });
      soundEngine.playWhistle();
      setActiveRoomCode(res.roomCode);
      setMode('LOBBY');
      window.history.replaceState(null, '', `?room=${res.roomCode}`);
    } catch (err) {
      setErrorMsg(formatLobbyError(err, 'Failed to create multiplayer room.'));
    } finally {
      setBusy(false);
    }
  };

  const handleLookupRoom = async () => {
    if (!user) return;
    const code = joinCodeInput.trim().toUpperCase();
    if (code.length < 4) {
      setErrorMsg('Enter a valid 6-character room code.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      const room = await fetchRoomForJoinOrReconnect(code);
      if (!room) {
        setErrorMsg(`No room found with code "${code}".`);
        setPreviewRoom(null);
        return;
      }
      if (room.memberUids.includes(user.uid)) {
        const myClub = room.leagueData.publicClubs.find((c) => c.ownerUid === user.uid);
        if (room.status === 'ACTIVE' && myClub) {
          onEnterActiveRoom(room.roomCode, myClub.id);
          return;
        }
        setActiveRoomCode(room.roomCode);
        setMode('LOBBY');
        return;
      }
      setPreviewRoom(room);
      const taken = room.leagueData.claimedSlots || [1];
      const openSlot = ([1, 2, 3] as const).find((s) => !taken.includes(s));
      if (openSlot) applySlotPreset(openSlot, true);
    } catch (err) {
      setErrorMsg(formatLobbyError(err, 'Unable to look up room.'));
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !previewRoom) return;
    const trimmedTag = joinShortCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (trimmedTag.length < 2) {
      setErrorMsg('Club 3-letter tag must contain at least 2 letters or numbers.');
      return;
    }
    if (!joinClubName.trim()) {
      setErrorMsg('Enter a valid club name.');
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await upsertUserProfile(user);
      const res = await joinMultiplayerRoom({
        user,
        roomCode: previewRoom.roomCode,
        slot: joinSlot,
        displayName: user.displayName || user.email?.split('@')[0] || `Brother ${joinSlot}`,
        clubName: joinClubName.trim(),
        shortCode: trimmedTag.slice(0, 3),
        stadiumName: joinStadium.trim(),
        formation: joinFormation,
      });
      soundEngine.playDealSigned();
      setActiveRoomCode(res.roomCode);
      setMode('LOBBY');
      window.history.replaceState(null, '', `?room=${res.roomCode}`);
    } catch (err) {
      setErrorMsg(formatLobbyError(err, 'Failed to join room.'));
    } finally {
      setBusy(false);
    }
  };

  const handleStartMatch = async () => {
    if (!user || !liveRoom) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await startMultiplayerRoom(liveRoom.roomCode, user);
      soundEngine.playWhistle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not start game.');
    } finally {
      setBusy(false);
    }
  };

  const inviteUrl = activeRoomCode ? `${window.location.origin}/?room=${activeRoomCode}` : '';

  const copyInviteLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  const shareInviteLink = async () => {
    if (!inviteUrl) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Pitch Dynasty 3-Brother League!',
          text: `Join room ${activeRoomCode} to manage your club live:`,
          url: inviteUrl,
        });
      } catch {
        void copyInviteLink();
      }
    } else {
      void copyInviteLink();
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#0B1117] text-slate-100 px-4 py-6 md:px-10 flex flex-col items-center">
      <div className="w-full max-w-4xl flex flex-col gap-6">
        {/* Top Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2.5 rounded-lg bg-[#131D28] hover:bg-[#1B2837] border border-white/10 text-slate-300 cursor-pointer"
              aria-label="Back to Title Screen"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <p className="text-xs font-mono text-emerald-400">
                LIVE MULTI-DEVICE · CLOUD FIRESTORE + POSTGRESQL
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-extrabold text-white">
                3-Brother Live Multiplayer Hub
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton />
            {user && (
              <button
                type="button"
                onClick={() => void signOut(auth)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#131D28] hover:bg-rose-500/20 border border-white/10 text-xs font-semibold text-slate-300 hover:text-rose-300 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>

        {/* Auth Profile Card */}
        {!user ? (
          <div className="rounded-2xl bg-[#131D28] border border-emerald-500/30 p-6 md:p-8 flex flex-col items-start gap-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center">
                <Smartphone className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  Sign in with Google to Play on Separate Phones
                </h2>
                <p className="text-xs text-slate-400">
                  Each brother signs in with their own Google account &amp; unique Player ID. Your club&apos;s finances, OVRs, and academy stay private.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={authBusy}
              onClick={handleGoogleSignIn}
              className="flex items-center gap-3 px-6 py-3.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
            >
              <Shield className="w-4 h-4 text-emerald-600" />
              <span>{authBusy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
            </button>
          </div>
        ) : (
          <div className="rounded-xl bg-[#131D28] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Player'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full border border-emerald-400/50"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center font-bold text-emerald-300">
                  {(user.displayName || user.email || 'P')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {user.displayName || 'Club Owner'} · <span className="text-emerald-400">{user.email}</span>
                </p>
                <p className="text-[11px] font-mono text-slate-400 truncate">
                  Unique Player ID: {user.uid}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
              Verified Account
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {/* Signed-In Lobby Flows */}
        {user && mode === 'HOME' && (
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setErrorMsg(null);
                  setMode('CREATE');
                }}
                className="rounded-2xl bg-[#131D28] hover:bg-[#182534] border border-emerald-500/35 p-6 text-left flex flex-col gap-3 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                  <Plus className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Create New Game Room
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Host a new 3-brother league, pick your club, get an invite code &amp; link to text your brothers.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setErrorMsg(null);
                  setMode('JOIN');
                }}
                className="rounded-2xl bg-[#131D28] hover:bg-[#182534] border border-amber-400/35 p-6 text-left flex flex-col gap-3 transition-colors cursor-pointer"
              >
                <div className="w-11 h-11 rounded-xl bg-amber-400/15 flex items-center justify-center">
                  <Users className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-white">
                    Join Room by Code
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Enter your brother&apos;s 6-character code, claim Brother 2 or Brother 3 (Rapid FC), and sync live.
                  </p>
                </div>
              </button>
            </div>

            {/* Active / Reconnectable Rooms */}
            <div className="rounded-2xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold text-white">
                  Your Active Rooms (Reconnect Anytime)
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    listMyMultiplayerRooms(user.uid).then(setMyRooms).catch(() => {})
                  }
                  className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              {myRooms.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">
                  No joined multiplayer rooms yet. Create a room or enter your brother&apos;s room code above.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {myRooms.map((r) => {
                    const myClub = r.leagueData.publicClubs.find((c) => c.ownerUid === user.uid);
                    return (
                      <div
                        key={r.roomCode}
                        className="rounded-xl bg-[#0B1117] border border-white/10 p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                              {r.roomCode}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {r.status === 'ACTIVE' ? `Live · MW ${r.currentMatchweek}/${r.totalMatchweeks}` : 'In Lobby'}
                            </span>
                          </div>
                          <p className="font-semibold text-white truncate mt-1">{r.name}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {myClub ? `${myClub.name} (${myClub.shortCode})` : 'Member'} · {r.memberUids.length}/3 Brothers
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (r.status === 'ACTIVE' && myClub) {
                              onEnterActiveRoom(r.roomCode, myClub.id);
                            } else {
                              setActiveRoomCode(r.roomCode);
                              setMode('LOBBY');
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                        >
                          {r.status === 'ACTIVE' ? 'Reconnect' : 'Open Lobby'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CREATE ROOM FORM */}
        {user && mode === 'CREATE' && (
          <form
            onSubmit={handleCreateRoom}
            className="rounded-2xl bg-[#131D28] border border-white/10 p-6 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-bold text-white">
                Host New 3-Brother League Room
              </h2>
              <button
                type="button"
                onClick={() => setMode('HOME')}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-slate-400">League Name</span>
                <input
                  type="text"
                  maxLength={32}
                  value={leagueName}
                  onChange={(e) => setLeagueName(e.target.value)}
                  className="px-3 py-2.5 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                />
              </label>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-slate-400">League Size</span>
                <div className="grid grid-cols-3 gap-2">
                  {([4, 6, 8] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setTotalClubs(cnt)}
                      className={`py-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                        totalClubs === cnt
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#0B1117] border border-white/10 text-slate-300'
                      }`}
                    >
                      {cnt} Clubs
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs text-slate-400">Starting Budget</span>
                <div className="grid grid-cols-3 gap-2">
                  {[15, 25, 40].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setStartingBudget(val)}
                      className={`py-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                        startingBudget === val
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#0B1117] border border-white/10 text-slate-300'
                      }`}
                    >
                      ${val}M
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs text-slate-400">Claim Your Seat</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {([
                  { slot: 1 as const, label: 'Brother 1 · Apex Rovers FC' },
                  { slot: 2 as const, label: 'Brother 2 · Crimson Kings FC' },
                  { slot: 3 as const, label: 'Brother 3 · Rapid FC' },
                ]).map((opt) => (
                  <button
                    key={opt.slot}
                    type="button"
                    onClick={() => applySlotPreset(opt.slot, false)}
                    className={`p-3 rounded-xl border text-xs font-bold text-left cursor-pointer ${
                      hostSlot === opt.slot
                        ? 'bg-emerald-500/15 border-emerald-400 text-white'
                        : 'bg-[#0B1117] border-white/10 text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Your Club Name</span>
                <input
                  type="text"
                  maxLength={24}
                  value={clubName}
                  onChange={(e) => setClubName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">3-Letter Tag</span>
                <input
                  type="text"
                  maxLength={3}
                  value={shortCode}
                  onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                  className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm font-mono uppercase text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Stadium Name</span>
                <input
                  type="text"
                  maxLength={24}
                  value={stadiumName}
                  onChange={(e) => setStadiumName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs text-slate-400">Formation</span>
                <select
                  value={formation}
                  onChange={(e) => setFormation(e.target.value as FormationId)}
                  className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                >
                  {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
                    <option key={f} value={f}>
                      {FORMATIONS[f].name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer self-start"
            >
              {busy ? 'Creating Room & Saving to Cloud...' : 'Create Multiplayer Room'}
            </button>
          </form>
        )}

        {/* JOIN ROOM FORM */}
        {user && mode === 'JOIN' && (
          <div className="rounded-2xl bg-[#131D28] border border-white/10 p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-2xl font-bold text-white">
                Join Your Brother&apos;s Room
              </h2>
              <button
                type="button"
                onClick={() => setMode('HOME')}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Back
              </button>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <input
                type="text"
                maxLength={10}
                placeholder="Enter 6-char room code (e.g. X7K9P2)"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                className="flex-1 min-w-[200px] px-4 py-3 rounded-xl bg-[#0B1117] border border-white/15 text-base font-mono tracking-widest uppercase text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleLookupRoom}
                className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
              >
                {busy ? 'Finding...' : 'Find Room'}
              </button>
            </div>

            {previewRoom && (
              <form onSubmit={handleJoinRoom} className="flex flex-col gap-4 border-t border-white/10 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono text-emerald-400">ROOM {previewRoom.roomCode}</p>
                    <h3 className="font-display text-xl font-bold text-white">{previewRoom.name}</h3>
                  </div>
                  <span className="text-xs text-slate-400">
                    {previewRoom.memberUids.length}/3 Brothers Joined · ${previewRoom.leagueData.config.startingBudget}M Budget
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {([1, 2, 3] as const).map((slot) => {
                    const taken = (previewRoom.leagueData.claimedSlots || []).includes(slot);
                    const slotClub = previewRoom.leagueData.publicClubs.find(
                      (c) => c.brotherSlot === slot
                    );
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={taken}
                        onClick={() => applySlotPreset(slot, true)}
                        className={`p-3 rounded-xl border text-left text-xs ${
                          taken
                            ? 'bg-slate-900/60 border-white/5 text-slate-500 cursor-not-allowed'
                            : joinSlot === slot
                              ? 'bg-emerald-500/15 border-emerald-400 text-white cursor-pointer'
                              : 'bg-[#0B1117] border-white/10 text-slate-300 cursor-pointer'
                        }`}
                      >
                        <p className="font-bold">
                          Brother {slot} {taken ? '(Claimed)' : '(Open)'}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {slotClub?.name || `Slot ${slot}`}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-slate-400">Your Club Name</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={joinClubName}
                      onChange={(e) => setJoinClubName(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-slate-400">3-Letter Tag</span>
                    <input
                      type="text"
                      maxLength={3}
                      value={joinShortCode}
                      onChange={(e) => setJoinShortCode(e.target.value.toUpperCase())}
                      className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm font-mono uppercase text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-slate-400">Stadium Name</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={joinStadium}
                      onChange={(e) => setJoinStadium(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs text-slate-400">Formation</span>
                    <select
                      value={joinFormation}
                      onChange={(e) => setJoinFormation(e.target.value as FormationId)}
                      className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white"
                    >
                      {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
                        <option key={f} value={f}>
                          {FORMATIONS[f].name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer self-start"
                >
                  {busy ? 'Joining Room...' : 'Claim Seat & Enter Lobby'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* LIVE ROOM LOBBY */}
        {user && mode === 'LOBBY' && liveRoom && (
          <div className="rounded-2xl bg-[#131D28] border border-emerald-500/30 p-6 flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-xs font-mono text-emerald-400">LIVE ROOM LOBBY</p>
                <h2 className="font-display text-3xl font-bold text-white">{liveRoom.name}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="px-4 py-2 rounded-xl bg-[#0B1117] border border-amber-400/35 text-center">
                  <p className="text-[10px] text-slate-400">ROOM CODE</p>
                  <p className="font-mono text-lg font-extrabold tracking-widest text-amber-400">
                    {liveRoom.roomCode}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={copyInviteLink}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0B1117] hover:bg-[#192634] border border-white/10 text-xs font-semibold text-white cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Link Copied' : 'Copy Invite Link'}</span>
                </button>

                <button
                  type="button"
                  onClick={shareInviteLink}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {/* Joined Brothers Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {([1, 2, 3] as const).map((slot) => {
                const slotPublic = liveRoom.leagueData.publicClubs.find(
                  (c) => c.brotherSlot === slot
                );
                const member = slotPublic?.ownerUid ? liveMembers[slotPublic.ownerUid] : undefined;
                const isHost = slotPublic?.ownerUid === liveRoom.hostUid;
                const claimed = Boolean(slotPublic?.ownerUid);

                return (
                  <div
                    key={slot}
                    className={`rounded-xl p-4 border flex items-center gap-3 ${
                      claimed
                        ? 'bg-[#0B1117] border-emerald-500/35'
                        : 'bg-[#0B1117]/50 border-dashed border-white/10 opacity-75'
                    }`}
                  >
                    {slotPublic && (
                      <ClubCrest
                        crestId={slotPublic.crestId}
                        crestImageUrl={slotPublic.crestImageUrl}
                        primaryColor={slotPublic.primaryColor}
                        secondaryColor={slotPublic.secondaryColor}
                        shortCode={slotPublic.shortCode}
                        size={42}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            claimed ? (member?.online !== false ? 'bg-emerald-400' : 'bg-amber-400') : 'bg-slate-600'
                          }`}
                        />
                        <span className="text-[11px] font-mono text-slate-400">
                          Brother {slot}
                        </span>
                        {isHost && <Crown className="w-3 h-3 text-amber-400" />}
                      </div>
                      <p className="text-sm font-bold text-white truncate">
                        {slotPublic?.name || `Seat ${slot}`}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {claimed ? (
                          <span className="text-emerald-300 flex items-center gap-1">
                            <UserCheck className="w-3 h-3" /> {member?.displayName || slotPublic?.ownerName}
                          </span>
                        ) : (
                          'Waiting for brother to join...'
                        )}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
              <p className="text-xs text-slate-400">
                Invite up to 3 brothers using the code or link above. You can kick off with 1, 2, or all 3 brothers joined (any unclaimed brother club runs until claimed or as AI).
              </p>

              {liveRoom.hostUid === user.uid ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStartMatch}
                  className="flex items-center gap-2 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{busy ? 'Starting League...' : 'Start League Season 1'}</span>
                </button>
              ) : (
                <span className="px-4 py-2.5 rounded-xl bg-[#0B1117] border border-white/10 text-xs font-semibold text-amber-300">
                  Waiting for Host to Start Season 1...
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { useGame, type Player, type TriviaCategory } from '../context/GameContext';
import { v4 as uuidv4 } from 'uuid';
import { Plus, Users, Play, Settings } from 'lucide-react';

const SetupView: React.FC = () => {
  const { players, setPlayers, settings, setSettings, setGameStarted } = useGame();
  const [newPlayerName, setNewPlayerName] = useState('');
  const [categories, setCategories] = useState<TriviaCategory[]>([]);

  useEffect(() => {
    fetch('https://opentdb.com/api_category.php')
      .then(r => r.json())
      .then(data => setCategories(data.trivia_categories ?? []))
      .catch(() => {});
  }, []);

  const addPlayer = () => {
    if (newPlayerName.trim() && players.length < 20) {
      const newPlayer: Player = {
        id: uuidv4(),
        name: newPlayerName.trim(),
        score: 0,
        isActive: players.length === 0,
      };
      setPlayers([...players, newPlayer]);
      setNewPlayerName('');
    }
  };

  const startGame = () => {
    if (players.length >= 1) setGameStarted(true);
  };

  return (
    <div className="p-5 sm:p-8 text-violet-50">
      <header className="text-center mb-10">
        <h1 className="text-3xl sm:text-5xl font-black text-violet-400 mb-2">
          Trivia@Shindig
        </h1>
        <p className="text-violet-400/60 font-medium">Trivia Night, anywhere.</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
        {/* Left Column: Player Setup */}
        <section className="space-y-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="text-cyan-400" />
            <h2 className="text-2xl font-bold">Players ({players.length}/20)</h2>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addPlayer()}
              placeholder="Enter team/player name..."
              className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-slate-800/50 border-2 border-slate-700 focus:border-violet-500 outline-none transition-all placeholder:text-slate-500 text-violet-50"
            />
            <button
              onClick={addPlayer}
              aria-label="Add player"
              disabled={players.length >= 20 || !newPlayerName.trim()}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-slate-700 text-white p-3 rounded-xl transition-colors"
            >
              <Plus />
            </button>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-2">
            {players.map((player) => (
              <div
                key={player.id}
                className="flex items-center justify-between p-4 bg-slate-800/40 rounded-xl border border-violet-500/20"
              >
                <span className="font-bold text-violet-100 min-w-0 break-words mr-4">{player.name}</span>
                <button
                  onClick={() => setPlayers(players.filter(p => p.id !== player.id))}
                  className="text-pink-400 hover:text-pink-300 transition-colors text-sm font-bold p-3 -m-3 shrink-0"
                >
                  Remove
                </button>
              </div>
            ))}
            {players.length === 0 && (
              <p className="text-center text-slate-500 py-8 italic">No players added yet.</p>
            )}
          </div>
        </section>

        {/* Right Column: Game Settings */}
        <section className="space-y-5">
          <div className="flex items-center gap-2 mb-4">
            <Settings className="text-pink-400" />
            <h2 className="text-2xl font-bold">Settings</h2>
          </div>

          {/* Point Limit */}
          <div>
            <label className="block text-xs font-black text-violet-400/50 mb-2 uppercase tracking-widest">Point Limit</label>
            <select
              value={settings.pointLimit}
              onChange={(e) => setSettings({ ...settings, pointLimit: Number(e.target.value) })}
              className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border-2 border-slate-700 outline-none focus:border-violet-500 transition-all text-violet-50"
            >
              <option value={10} className="bg-slate-900">10 Points</option>
              <option value={20} className="bg-slate-900">20 Points</option>
              <option value={50} className="bg-slate-900">50 Points</option>
            </select>
          </div>

          {/* Difficulty */}
          <div>
            <label className="block text-xs font-black text-violet-400/50 mb-2 uppercase tracking-widest">Difficulty</label>
            <div className="grid grid-cols-2 gap-2">
              {(['any', 'easy', 'medium', 'hard'] as const).map((diff) => (
                <button
                  key={diff}
                  onClick={() => setSettings({ ...settings, difficulty: diff })}
                  className={`px-4 py-2 rounded-lg font-bold capitalize transition-all ${
                    settings.difficulty === diff
                      ? 'bg-violet-600 text-white'
                      : 'bg-slate-800/50 text-slate-400 hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-black text-violet-400/50 mb-2 uppercase tracking-widest">Category</label>
            <select
              value={settings.categoryId ?? ''}
              onChange={(e) => setSettings({ ...settings, categoryId: e.target.value === '' ? null : Number(e.target.value) })}
              className="w-full px-4 py-3 rounded-xl bg-slate-800/50 border-2 border-slate-700 outline-none focus:border-violet-500 transition-all text-violet-50"
            >
              <option value="" className="bg-slate-900">Any Category</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id} className="bg-slate-900">{cat.name}</option>
              ))}
            </select>
          </div>
        </section>
      </div>

      <button
        onClick={startGame}
        disabled={players.length === 0}
        className="w-full mt-10 bg-violet-600 hover:bg-violet-500 disabled:bg-slate-700 text-white font-black py-4 rounded-2xl flex items-center justify-center gap-2 text-xl transition-all transform hover:scale-[1.02] active:scale-95"
      >
        <Play fill="currentColor" size={20} />
        Start Game
      </button>

      <div className="mt-8 text-center space-y-4">
        <p className="text-slate-400 text-sm">
          Questions come from{' '}
          <a
            href="https://opentdb.com"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-cyan-400 hover:text-cyan-300 underline transition-colors"
          >
            Open Trivia Database
          </a>
          , used under{' '}
          <a
            href="https://creativecommons.org/licenses/by-sa/4.0/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-200 transition-colors"
          >
            CC BY-SA 4.0
          </a>
          . Thanks to everyone who contributes!
        </p>
        <a
          href="https://buymeacoffee.com/joejewe"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-slate-500 hover:text-yellow-400 transition-colors text-sm font-medium"
        >
          ☕ Buy me a coffee
        </a>
      </div>
    </div>
  );
};

export default SetupView;

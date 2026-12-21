import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Trophy } from "lucide-react";
import axiosInstance from "../api/axiosInstance";
import { useAuth } from "../context/AuthContext";

const Leaderboard = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user: currentUser } = useAuth();

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data } = await axiosInstance.get("/user/leaderboard");
      setUsers(Array.isArray(data) ? data : []);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Unable to load the leaderboard."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10 text-gray-900 transition-colors dark:bg-[#1a1a1a] dark:text-gray-100 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-yellow-100 px-3 py-1 text-sm font-semibold text-yellow-800 dark:bg-yellow-500/10 dark:text-yellow-400">
              <Trophy size={16} />
              Community rankings
            </div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Leaderboard
            </h1>
            <p className="mt-2 text-gray-600 dark:text-gray-400">
              See how you rank against other problem solvers.
            </p>
          </div>
          <button
            type="button"
            onClick={loadLeaderboard}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-semibold transition-colors hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#383838] dark:bg-[#262626] dark:hover:bg-[#303030] sm:self-auto"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </header>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-[#303030] dark:bg-[#222222]">
          {error ? (
            <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <p className="text-red-600 dark:text-red-400">{error}</p>
              <button
                type="button"
                onClick={loadLeaderboard}
                className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-bold text-black transition-colors hover:bg-yellow-400"
              >
                Try again
              </button>
            </div>
          ) : loading ? (
            <div className="flex min-h-56 items-center justify-center">
              <div
                className="h-9 w-9 animate-spin rounded-full border-4 border-gray-200 border-t-yellow-500 dark:border-[#3a3a3a] dark:border-t-yellow-500"
                role="status"
                aria-label="Loading leaderboard"
              />
            </div>
          ) : users.length === 0 ? (
            <p className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
              No leaderboard entries yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500 dark:border-[#303030] dark:bg-[#272727] dark:text-gray-400">
                  <tr>
                    <th scope="col" className="w-24 px-6 py-4 font-semibold">
                      Rank
                    </th>
                    <th scope="col" className="px-6 py-4 font-semibold">
                      User
                    </th>
                    <th scope="col" className="px-6 py-4 text-right font-semibold">
                      Score
                    </th>
                    <th scope="col" className="px-6 py-4 text-right font-semibold">
                      Solved
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-[#303030]">
                  {users.map((leader) => {
                    const name =
                      [leader.firstName, leader.lastName]
                        .filter(Boolean)
                        .join(" ") || "Anonymous user";
                    const initials = name
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join("")
                      .toUpperCase();
                    const isCurrentUser =
                      currentUser?._id && leader._id === currentUser._id;

                    return (
                      <tr
                        key={leader._id}
                        className={`transition-colors hover:bg-gray-50 dark:hover:bg-[#292929] ${
                          isCurrentUser ? "bg-yellow-50/70 dark:bg-yellow-500/5" : ""
                        }`}
                      >
                        <td className="px-6 py-4 font-bold tabular-nums">
                          <span
                            className={
                              leader.rank <= 3
                                ? "text-yellow-600 dark:text-yellow-400"
                                : "text-gray-500 dark:text-gray-400"
                            }
                          >
                            #{leader.rank}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {leader.profileImage ? (
                              <img
                                src={leader.profileImage}
                                alt=""
                                className="h-10 w-10 rounded-full border border-gray-200 object-cover dark:border-[#383838]"
                              />
                            ) : (
                              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-600 dark:bg-[#383838] dark:text-gray-200">
                                {initials}
                              </span>
                            )}
                            <span className="font-semibold">
                              {name}
                              {isCurrentUser && (
                                <span className="ml-2 text-xs font-medium text-yellow-700 dark:text-yellow-400">
                                  You
                                </span>
                              )}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right font-bold tabular-nums">
                          {Number(leader.score || 0).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-right tabular-nums text-gray-600 dark:text-gray-300">
                          {Number(leader.solved || 0).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default Leaderboard;

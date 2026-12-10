import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { CATEGORIES, conceptById, concepts, type Category } from "./data/concepts";
import { CardTile } from "./components/CardTile";
import { Lightbox } from "./components/Lightbox";
import { gridHost } from "./three/host";

type Filter = "All" | Category;

const FILTERS: Filter[] = ["All", ...CATEGORIES];

export default function App() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [openId, setOpenId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get("q") ?? "";
    const category = params.get("category");
    const card = params.get("card");
    if (q) setQuery(q);
    if (category && FILTERS.includes(category as Filter)) setFilter(category as Filter);
    if (card && conceptById(card)) setOpenId(card);
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (filter !== "All") params.set("category", filter);
    if (openId) params.set("card", openId);
    const search = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  }, [query, filter, openId, mounted]);

  useEffect(() => {
    gridHost.setPaused(!!openId);
    return () => gridHost.setPaused(false);
  }, [openId]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return concepts.filter((card) => {
      if (filter !== "All" && card.category !== filter) return false;
      if (!needle) return true;
      return `${card.title} ${card.subtitle} ${card.definition} ${card.prompt} ${card.category}`
        .toLowerCase()
        .includes(needle);
    });
  }, [query, filter]);

  const openCard = openId ? conceptById(openId) ?? null : null;

  const navigation = visible.length ? visible : concepts;
  const currentIndex = openCard ? navigation.findIndex((card) => card.id === openCard.id) : -1;
  const step = (direction: 1 | -1) => {
    if (!openCard) return;
    const base = currentIndex === -1 ? 0 : currentIndex;
    const next = (base + direction + navigation.length) % navigation.length;
    setOpenId(navigation[next].id);
  };

  return (
    <div className="app">
      <header className="header">
        <div className="container header-row">
          <h1 className="brand">AAA Tech</h1>
          <div className="search">
            <MagnifyingGlass size={18} weight="regular" className="search-icon" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search"
              aria-label="Search techniques"
              spellCheck={false}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
        </div>
        <nav className="container pills" aria-label="Categories">
          {FILTERS.map((item) => {
            const active = item === filter;
            return (
              <motion.button
                key={item}
                type="button"
                className={`pill${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => setFilter(item)}
                whileTap={{ scale: 0.97 }}
              >
                {active && <motion.span className="pill-bg" layoutId="pill-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                <span className="pill-label">{item}</span>
              </motion.button>
            );
          })}
        </nav>
      </header>

      <main className="container main">
        <div className="grid">
          <AnimatePresence initial={false}>
            {visible.map((card, index) => (
              <CardTile key={card.id} card={card} index={index} onOpen={setOpenId} />
            ))}
          </AnimatePresence>
        </div>
        {visible.length === 0 && (
          <div className="empty">
            <p>Nothing matches that.</p>
            <button
              type="button"
              className="empty-reset"
              onClick={() => {
                setQuery("");
                setFilter("All");
              }}
            >
              Clear
            </button>
          </div>
        )}
      </main>

      <AnimatePresence mode="wait">
        {openCard && (
          <Lightbox
            key={openCard.id}
            card={openCard}
            onClose={() => setOpenId(null)}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

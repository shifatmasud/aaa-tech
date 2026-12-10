import { memo } from "react";
import { motion } from "framer-motion";
import type { Concept } from "../data/concepts";
import { SceneSlot } from "./SceneSlot";

type Props = {
  card: Concept;
  index: number;
  onOpen: (id: string) => void;
};

export const CardTile = memo(function CardTile({ card, index, onOpen }: Props) {
  return (
    <motion.article
      className="card"
      id={card.id}
      data-card-id={card.id}
      data-category={card.category}
      role="button"
      tabIndex={0}
      aria-label={`${card.title}. ${card.definition}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 6 }}
      transition={{ duration: 0.28, delay: Math.min(index, 12) * 0.012, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.995 }}
      onClick={() => onOpen(card.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(card.id);
        }
      }}
    >
      <div className="thumb-wrap">
        <SceneSlot sceneId={card.id} />
      </div>
      <div className="card-body">
        <h3>{card.title}</h3>
        <p>{card.definition}</p>
      </div>
    </motion.article>
  );
});

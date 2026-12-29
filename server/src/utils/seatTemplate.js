import { isBusType, isSleeperType, defaultLayout } from '../services/fleet.constants.js';
import { ApiError } from './ApiError.js';

const clampInt = (val, min, max, fallback) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
};

const leftPosition = (indexInBlock, blockWidth) => {
  if (blockWidth <= 1) return 'window';
  if (indexInBlock === 0) return 'window';
  if (indexInBlock === blockWidth - 1) return 'aisle';
  return 'middle';
};

const rightPosition = (indexInBlock, blockWidth) => {
  if (blockWidth <= 1) return 'window';
  if (indexInBlock === blockWidth - 1) return 'window';
  if (indexInBlock === 0) return 'aisle';
  return 'middle';
};

export const resolveBusLayout = (type, layout) => {
  const fallback = defaultLayout(type);
  if (isSleeperType(type)) {
    return {
      left: clampInt(layout?.left, 1, 2, fallback.left),
      right: clampInt(layout?.right, 1, 2, fallback.right),
    };
  }
  if (isBusType(type)) {
    return {
      left: clampInt(layout?.left, 1, 3, fallback.left),
      right: clampInt(layout?.right, 1, 3, fallback.right),
    };
  }
  return {
    left: clampInt(layout?.left, 1, 2, fallback.left),
    right: clampInt(layout?.right, 1, 2, fallback.right),
  };
};

export const generateSeatTemplate = ({ type, seatingCapacity, layout, existingTemplate = [], seatPriceDeltas = {} }) => {
  const cap = Number(seatingCapacity);
  if (!Number.isInteger(cap) || cap < 1 || cap > 80) {
    throw new ApiError(400, 'Seating capacity must be an integer between 1 and 80');
  }

  const deltaMap = new Map();
  for (const s of existingTemplate || []) {
    deltaMap.set(String(s.seatNumber), Number(s.priceDelta || 0));
  }
  for (const [k, v] of Object.entries(seatPriceDeltas || {})) {
    const n = Number(v);
    if (Number.isFinite(n)) deltaMap.set(String(k), Math.max(-100000, Math.min(100000, Math.round(n))));
  }

  const seats = [];
  const pushSeat = (seatNumber, row, column, deck, position, berth) => {
    seats.push({
      seatNumber,
      row,
      column,
      deck,
      position,
      berth,
      priceDelta: deltaMap.get(seatNumber) ?? 0,
    });
  };

  if (!isBusType(type)) {
    for (let i = 0; i < cap; i++) {
      const row = Math.floor(i / 2) + 1;
      const column = (i % 2) + 1;
      pushSeat(String(i + 1), row, column, 'main', column === 1 ? 'window' : 'aisle', 'seater');
    }
  } else if (isSleeperType(type)) {
    const { left, right } = resolveBusLayout(type, layout);
    const colsPerRow = left + right;
    const lowerCount = Math.ceil(cap / 2);
    const upperCount = cap - lowerCount;
    const fillDeck = (count, deck, prefix) => {
      for (let j = 0; j < count; j++) {
        const row = Math.floor(j / colsPerRow) + 1;
        const posInRow = j % colsPerRow;
        const column = posInRow + 1;
        const position =
          posInRow < left
            ? leftPosition(posInRow, left)
            : rightPosition(posInRow - left, right);
        pushSeat(`${prefix}${j + 1}`, row, column, deck, position, 'sleeper');
      }
    };
    fillDeck(lowerCount, 'lower', 'L');
    fillDeck(upperCount, 'upper', 'U');
  } else {
    const { left, right } = resolveBusLayout(type, layout);
    const perRow = left + right;
    for (let i = 0; i < cap; i++) {
      const row = Math.floor(i / perRow) + 1;
      const posInRow = i % perRow;
      const column = posInRow + 1;
      const position =
        posInRow < left
          ? leftPosition(posInRow, left)
          : rightPosition(posInRow - left, right);
      pushSeat(String(i + 1), row, column, 'main', position, 'seater');
    }
  }

  const unique = new Set(seats.map((s) => s.seatNumber));
  if (seats.length !== cap || unique.size !== cap) {
    throw new ApiError(500, 'Seat template generation failed to produce a unique seat set');
  }
  return seats;
};

import React from 'react';
import { getAssetUrl } from '../data/characters';

export const ELEMENT_ASSETS = {
  fire: 'Kontrolla_Data/Element Type/Fire.png',
  lightning: 'Kontrolla_Data/Element Type/Lighting emoji.png',
  lighting: 'Kontrolla_Data/Element Type/Lighting emoji.png',
  magic: 'Kontrolla_Data/Element Type/MAGIC WAND HIGH RES.png',
  poison: 'Kontrolla_Data/Element Type/Poison.png',
  punch: 'Kontrolla_Data/Element Type/Punch.png'
};

/**
 * Resolves an element name, weakness object, or emoji string to an array of official icon metadata
 * @param {string|object} input - Element name, weakness object, or emoji string
 * @returns {Array<{key: string, name: string, path: string, url: string, alt: string}>}
 */
export function getElementIcons(input) {
  if (!input) return [];

  // If input is an object with type/name/element/icon (e.g. char.weakness)
  let rawStr = '';
  if (typeof input === 'object') {
    rawStr = input.type || input.name || input.element || input.icon || '';
  } else {
    rawStr = String(input);
  }

  const strLower = rawStr.toLowerCase();
  const matched = [];

  // 1. Magic
  if (strLower.includes('magic') || rawStr.includes('✨')) {
    matched.push({
      key: 'magic',
      name: 'Magic',
      path: ELEMENT_ASSETS.magic,
      url: getAssetUrl(ELEMENT_ASSETS.magic),
      alt: 'Magic'
    });
  }

  // 2. Poison
  if (strLower.includes('poison') || rawStr.includes('☠') || rawStr.includes('☠️')) {
    matched.push({
      key: 'poison',
      name: 'Poison',
      path: ELEMENT_ASSETS.poison,
      url: getAssetUrl(ELEMENT_ASSETS.poison),
      alt: 'Poison'
    });
  }

  // 3. Fire
  if (strLower.includes('fire') || strLower.includes('flame') || rawStr.includes('🔥')) {
    matched.push({
      key: 'fire',
      name: 'Fire',
      path: ELEMENT_ASSETS.fire,
      url: getAssetUrl(ELEMENT_ASSETS.fire),
      alt: 'Fire'
    });
  }

  // 4. Lightning
  if (strLower.includes('lightn') || strLower.includes('lighti') || rawStr.includes('⚡')) {
    matched.push({
      key: 'lightning',
      name: 'Lightning',
      path: ELEMENT_ASSETS.lightning,
      url: getAssetUrl(ELEMENT_ASSETS.lightning),
      alt: 'Lightning'
    });
  }

  // 5. Punch / Martial / Physical
  if (strLower.includes('punch') || strLower.includes('strike') || strLower.includes('slap') || rawStr.includes('🥊')) {
    matched.push({
      key: 'punch',
      name: 'Punch',
      path: ELEMENT_ASSETS.punch,
      url: getAssetUrl(ELEMENT_ASSETS.punch),
      alt: 'Punch'
    });
  }

  // Contextual fallbacks for custom classes in KontrolaArena if not yet matched:
  if (matched.length === 0) {
    if (strLower.includes('nature')) {
      matched.push({
        key: 'poison',
        name: 'Nature',
        path: ELEMENT_ASSETS.poison,
        url: getAssetUrl(ELEMENT_ASSETS.poison),
        alt: 'Nature'
      });
    } else if (strLower.includes('sonic')) {
      matched.push({
        key: 'punch',
        name: 'Sonic',
        path: ELEMENT_ASSETS.punch,
        url: getAssetUrl(ELEMENT_ASSETS.punch),
        alt: 'Sonic'
      });
    } else if (strLower.includes('shadow')) {
      matched.push({
        key: 'magic',
        name: 'Shadow',
        path: ELEMENT_ASSETS.magic,
        url: getAssetUrl(ELEMENT_ASSETS.magic),
        alt: 'Shadow'
      });
    }
  }

  return matched;
}

/**
 * Returns the primary URL string for a single element icon
 */
export function getElementIconUrl(elementType) {
  const icons = getElementIcons(elementType);
  return icons.length > 0 ? icons[0].url : '';
}

/**
 * ElementIcon component renders high-resolution PNG icon(s) for elements & weaknesses
 */
export default function ElementIcon({
  element,
  size = 18,
  showLabel = false,
  label = null,
  style = {},
  imgStyle = {},
  className = ''
}) {
  const icons = getElementIcons(element);

  if (!icons || icons.length === 0) {
    return null;
  }

  const dimension = typeof size === 'number' ? `${size}px` : size;

  return (
    <span
      className={`element-icon-group ${className}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        verticalAlign: 'middle',
        gap: '4px',
        lineHeight: 1,
        ...style
      }}
      title={typeof element === 'object' ? (element.type || element.name || '') : String(element)}
    >
      {icons.map((icon, idx) => (
        <img
          key={`${icon.key}-${idx}`}
          src={icon.url}
          alt={icon.alt}
          loading="lazy"
          style={{
            width: dimension,
            height: dimension,
            objectFit: 'contain',
            verticalAlign: 'middle',
            filter: 'drop-shadow(0 0 3px rgba(0,0,0,0.65))',
            display: 'inline-block',
            ...imgStyle
          }}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      ))}
      {showLabel && (
        <span style={{ marginLeft: '4px', fontSize: 'inherit', fontWeight: 'bold' }}>
          {label !== null ? label : (typeof element === 'object' ? (element.type || element.name) : String(element))}
        </span>
      )}
    </span>
  );
}

/*
 * From Uiverse.io by Praashoo7 - https://uiverse.io/Praashoo7/fat-horse-65
 * MIT License, Copyright (c) Praashoo7 (Prashant)
 */

import React from 'react';
import './retroTvNotFound.css';

export interface RetroTvNotFoundProps {
  screenLabel?: string;
}

/**
 * Renders the scoped animated vintage CRT television 404 illustration.
 * Shows animated CRT static on desktop (>=1025px) and SMPTE color bars on tablet/mobile (<=1024px).
 */
export const RetroTvNotFound: React.FC<RetroTvNotFoundProps> = ({ screenLabel = 'NOT FOUND' }) => {
  return (
    <div className="cf-tv404-wrapper" role="img" aria-label={`404 ${screenLabel}`}>
      <div className="cf-tv404-main">
        <div className="cf-tv404-antenna">
          <div className="cf-tv404-antenna-shadow" />
          <div className="cf-tv404-a1" />
          <div className="cf-tv404-a1d" />
          <div className="cf-tv404-a2" />
          <div className="cf-tv404-a2d" />
          <div className="cf-tv404-a-base" />
        </div>

        <div className="cf-tv404-tv">
          <div className="cf-tv404-curve">
            <svg
              className="cf-tv404-curve-svg"
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 189.929 189.929"
              aria-hidden="true"
            >
              <path d="M70.343,70.343c-30.554,30.553-44.806,72.7-39.102,115.635l-29.738,3.951C-5.442,137.659,11.917,86.34,49.129,49.13C86.34,11.918,137.664-5.445,189.928,1.502l-3.95,29.738C143.041,25.54,100.895,39.789,70.343,70.343z" />
            </svg>
          </div>

          <div className="cf-tv404-display-div">
            <div className="cf-tv404-screen-out">
              <div className="cf-tv404-screen-out1">
                <div className="cf-tv404-screen">
                  <span className="cf-tv404-notfound-text">{screenLabel}</span>
                </div>
                <div className="cf-tv404-screen-m">
                  <span className="cf-tv404-notfound-text">{screenLabel}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="cf-tv404-lines">
            <div className="cf-tv404-line1" />
            <div className="cf-tv404-line2" />
            <div className="cf-tv404-line3" />
          </div>

          <div className="cf-tv404-buttons-div">
            <div className="cf-tv404-b1">
              <div />
            </div>
            <div className="cf-tv404-b2" />
            <div className="cf-tv404-speakers">
              <div className="cf-tv404-g1">
                <div className="cf-tv404-g11" />
                <div className="cf-tv404-g12" />
                <div className="cf-tv404-g13" />
              </div>
              <div className="cf-tv404-g" />
              <div className="cf-tv404-g" />
            </div>
          </div>
        </div>

        <div className="cf-tv404-bottom">
          <div className="cf-tv404-base1" />
          <div className="cf-tv404-base2" />
          <div className="cf-tv404-base3" />
        </div>
      </div>

      <div className="cf-tv404-text-404" aria-hidden="true">
        <div className="cf-tv404-text-4041">4</div>
        <div className="cf-tv404-text-4042">0</div>
        <div className="cf-tv404-text-4043">4</div>
      </div>
    </div>
  );
};

export default RetroTvNotFound;

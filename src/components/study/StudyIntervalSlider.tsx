'use client'

import { type IntervalRange, intervalScaleColor, intervalScaleGradient } from '@/modules/cards/cards.schema'
import { Slider } from '@heroui/react'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { type ReactNode, useEffect, useRef, useState } from 'react'

const RULER_TICKS = 20
const RULER_MAJOR_EVERY = 5
// 按住超过该时长才显示间隔，快速点击不会闪现数字
const HOLD_REVEAL_MS = 300
// 松手即开始淡出，淡出过程中再提交：落点仍可见，动作连贯不停顿
const COMMIT_PAUSE_MS = 120

/** Renders children only after `active` has stayed true for HOLD_REVEAL_MS. */
function HoldReveal({ active, children }: { active: boolean, children: ReactNode }) {
  const [shown, setShown] = useState(false)
  useEffect(() => {
    if (!active) return
    const timer = setTimeout(() => setShown(true), HOLD_REVEAL_MS)
    return () => {
      clearTimeout(timer)
      setShown(false)
    }
  }, [active])
  return shown ? children : null
}

interface StudyIntervalSliderProps {
  range: IntervalRange
  value: number
  onChange: (seconds: number) => void
  onCommit: (seconds: number) => void
  isDisabled: boolean
  format: (seconds: number) => string
}

/**
 * Hard ↔ Easy colour scale. Tapping anywhere commits that interval on release; the number shows only while
 * the pointer is held down. Keyboard users move the pin with the arrow keys (the number shows while focused)
 * and commit with Enter.
 */
export default function StudyIntervalSlider({
  range, value, onChange, onCommit, isDisabled, format,
}: StudyIntervalSliderProps) {
  const t = useTranslations('study')
  const clamp = (v: number) => Math.min(Math.max(v, range.min), range.max)
  const [committing, setCommitting] = useState(false)
  const commitTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(commitTimer.current), [])
  // 提交失败（isPending 结束但卡片未切换）时恢复可点击
  const [wasDisabled, setWasDisabled] = useState(isDisabled)
  if (wasDisabled !== isDisabled) {
    setWasDisabled(isDisabled)
    if (!isDisabled) setCommitting(false)
  }
  const commitAfterPause = (seconds: number) => {
    setCommitting(true)
    commitTimer.current = setTimeout(() => onCommit(seconds), COMMIT_PAUSE_MS)
  }
  // react-aria 每次方向键调整也会触发 onChangeEnd；只有指针（鼠标/触摸）松开才提交，键盘用 Enter 提交
  const pointerDown = useRef(false)
  return (
    // 松手后（committing）整体淡出，避免下一张卡加载时刻度突然消失造成闪烁
    <div
      className={clsx(
        'group/scale flex flex-col gap-3 transition-opacity duration-200',
        (committing || isDisabled) && 'pointer-events-none opacity-0',
      )}
      onPointerDownCapture={() => {
        pointerDown.current = true
      }}
      onKeyDown={(e) => {
        // 任何按键都表示键盘交互：清除指针标记，避免之前一次未移动滑块的按压让方向键直接提交
        pointerDown.current = false
        if (e.key === 'Enter' && !committing) commitAfterPause(clamp(value))
      }}
    >
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted">{t('hard')}</span>
        <Slider
          aria-label={t('next-review')}
          className="flex-1 pt-10"
          minValue={range.min}
          // 范围收缩为单点时（urgency 0）保持 max > min，避免滑块位置计算除以 0
          maxValue={range.max > range.min ? range.max : range.min + 1}
          step={1}
          value={value}
          onChange={(v) => onChange(Math.min(v as number, range.max))}
          onChangeEnd={(v) => {
            if (!pointerDown.current) return
            pointerDown.current = false
            commitAfterPause(clamp(v as number))
          }}
          isDisabled={isDisabled}
        >
          {/* HeroUI 轨道两端有 12px 透明边框供滑块停靠，且起点边框会被涂成主题蓝；改为两端色并把渐变限制在边框内，
              使颜色与钉子位置对齐 */}
          <Slider.Track
            className="h-2.5 cursor-pointer bg-clip-padding transition-[height] group-hover/scale:h-3.5"
            style={{
              backgroundImage: intervalScaleGradient(range),
              borderInlineStartColor: intervalScaleColor(range.min, range),
              borderInlineEndColor: intervalScaleColor(range.max, range),
            }}
          >
            {/* 装饰性刻度（无数字），让轨道看起来像一把尺子；每 5 格一条长刻度 */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-full mt-1 flex items-start justify-between"
            >
              {Array.from({ length: RULER_TICKS + 1 }, (_, i) => (
                <span
                  key={i}
                  className={clsx('w-px bg-foreground/30', i % RULER_MAJOR_EVERY === 0 ? 'h-2.5' : 'h-1.5')}
                />
              ))}
            </div>
            {/* 地图钉：透明的 HeroUI 滑块容器 + 立在轨道上的 SVG 钉子；钉子是滑块的子元素，按下钉头等同按下滑块 */}
            <Slider.Thumb
              className="bg-transparent shadow-none after:hidden"
              style={{ backgroundColor: 'transparent' }}
            >
              {({ isDragging, isFocusVisible }) => {
                const label = (
                  <span
                    className={clsx(
                      'mb-1 whitespace-nowrap rounded-full px-2 py-0.5 shadow',
                      'text-xs font-medium text-white tabular-nums',
                    )}
                    style={{ backgroundColor: intervalScaleColor(value, range) }}
                  >
                    {format(clamp(value))}
                  </span>
                )
                return (
                  <span
                    className={clsx(
                      'pointer-events-none absolute bottom-1/2 left-1/2 flex -translate-x-1/2 flex-col items-center',
                      'origin-bottom transition-[scale] group-hover/scale:scale-110',
                      isDragging && 'scale-110',
                    )}
                  >
                    {isFocusVisible ? label : <HoldReveal active={isDragging}>{label}</HoldReveal>}
                    {/* 钉子可点击，并向四周扩大 8px 的隐形触控区域 */}
                    <span
                      className={clsx(
                        'pointer-events-auto relative cursor-grab active:cursor-grabbing',
                        "before:absolute before:-inset-2 before:content-['']",
                      )}
                    >
                      <svg width="24" height="32" viewBox="0 0 24 32" className="block drop-shadow-sm">
                        <path
                          d="M12 31C12 31 2 19.5 2 12a10 10 0 0 1 20 0c0 7.5-10 19-10 19z"
                          fill={intervalScaleColor(value, range)}
                          stroke="white"
                          strokeWidth="2"
                        />
                        <circle cx="12" cy="12" r="4" fill="white" />
                      </svg>
                    </span>
                  </span>
                )
              }}
            </Slider.Thumb>
          </Slider.Track>
        </Slider>
        <span className="text-xs text-muted">{t('easy')}</span>
      </div>
      <p className="text-center text-xs text-muted">{t('scale-hint')}</p>
    </div>
  )
}

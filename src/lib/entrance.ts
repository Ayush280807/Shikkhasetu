import { useState } from 'react'

let arrivedFinished = import.meta.env.SSR

/** Called at the start, and again as soon as another page is opened. */
export const setArrivedFinished = (value: boolean) => (arrivedFinished = value)

/**
 * The class that lets a page and its notices slide in. A page that came as finished HTML has none:
 * it is on the screen at once, and hiding it again to fade it in would only make people wait.
 */
export const useEntrance = () => useState(() => (arrivedFinished ? '' : 'animate-settle'))[0]

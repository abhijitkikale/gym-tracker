import bgFloor from './bg-floor.webp'
import bgPlates from './bg-plates.webp'
import bgRack from './bg-rack.webp'
import bannerCable from './banner-cable.webp'
import bannerPlates from './banner-plates.webp'
import bannerRack from './banner-rack.webp'
import figureFemale from './figure-female.webp'
import figureMale from './figure-male.webp'
import abs from './tile-abs.webp'
import bands from './tile-bands.webp'
import bench from './tile-bench.webp'
import curl from './tile-curl.webp'
import dbpress from './tile-dbpress.webp'
import deadlift from './tile-deadlift.webp'
import kettlebell from './tile-kettlebell.webp'
import legpress from './tile-legpress.webp'
import pulldown from './tile-pulldown.webp'
import ropes from './tile-ropes.webp'

export const photos = {
  bgFloor, bgPlates, bgRack, bannerCable, bannerPlates, bannerRack,
  figureFemale, figureMale,
  abs, bands, bench, curl, dbpress, deadlift, kettlebell, legpress, pulldown, ropes,
} as const

/** The ten athlete tiles, rotated one per day on Today. */
export const DAILY_TILES: readonly string[] = [
  pulldown, legpress, bench, deadlift, curl, ropes, abs, dbpress, bands, kettlebell,
]

import coupe from '../assets/cars/coupe.svg';
import hatchback from '../assets/cars/hatchback.svg';
import minivan from '../assets/cars/minivan.svg';
import pickup from '../assets/cars/pickup.svg';
import sedan from '../assets/cars/sedan.svg';
import suv from '../assets/cars/suv.svg';
import van from '../assets/cars/van.svg';
import wagon from '../assets/cars/wagon.svg';
import type { BodyType } from '../types';

const CAR_IMAGES: Record<BodyType, string> = {
  coupe,
  hatchback,
  minivan,
  pickup,
  sedan,
  suv,
  van,
  wagon,
};

const CarImage = ({ bodyType }: { bodyType: BodyType }) => (
  <img
    src={CAR_IMAGES[bodyType] ?? CAR_IMAGES.sedan}
    alt=''
    width={92}
    height={44}
  />
);

export default CarImage;

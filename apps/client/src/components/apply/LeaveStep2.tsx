import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Step 2 cannot be shown (reload, direct link, or Forward after an edit). An entry pushed by Continue
 * has step 1 behind it, so go back to that; otherwise turn this entry into step 1.
 */
export default function LeaveStep2() {
  const navigate = useNavigate();
  const pushedByContinue = useLocation().state !== null;
  const left = useRef(false); // StrictMode runs effects twice; going back twice would leave the flow

  useEffect(() => {
    if (left.current) return;
    left.current = true;
    if (pushedByContinue) navigate(-1);
    else navigate('/apply', { replace: true });
  }, [navigate, pushedByContinue]);

  return null;
}

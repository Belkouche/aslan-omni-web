import { useReducer, useCallback } from 'react';
import type { OmniClient } from '../OmniClient';
import type { OmniTarget, PayRequest, PayResult, PayStatus } from '../types';

type HookStatus = 'idle' | 'waiting' | PayStatus;
interface State { status: HookStatus; result?: PayResult; error?: Error; }
type Action =
  | { type: 'start' }
  | { type: 'result'; result: PayResult }
  | { type: 'error'; error: Error }
  | { type: 'reset' };

export const initialPaymentState: State = { status: 'idle' };

export function paymentReducer(state: State, action: Action): State {
  switch (action.type) {
    case 'start':  return { status: 'waiting' };
    case 'result': return { status: action.result.status, result: action.result };
    case 'error':  return { status: 'idle', error: action.error };
    case 'reset':  return initialPaymentState;
    default:       return state;
  }
}

export function useOmniPayment(client: OmniClient, target: OmniTarget) {
  const [state, dispatch] = useReducer(paymentReducer, initialPaymentState);
  const pay = useCallback(async (req: PayRequest) => {
    dispatch({ type: 'start' });
    try {
      const result = await client.pay(target, req);
      dispatch({ type: 'result', result });
      return result;
    } catch (e) {
      dispatch({ type: 'error', error: e as Error });
      throw e;
    }
  }, [client, target]);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  return { pay, reset, status: state.status, result: state.result, error: state.error };
}

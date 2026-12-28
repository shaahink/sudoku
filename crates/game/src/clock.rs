//! The clock (design.md §5). `last_ms` is when it last advanced, or nothing
//! while it is stopped. Time is passed in; nothing here reads one.

use crate::state::State;

/// Adds the time since the clock last advanced, if it is running. A phone
/// clock that went backwards adds nothing, and counting goes on from there.
pub fn advance(state: &mut State, now_ms: u64) {
    if let Some(last_ms) = state.last_ms {
        let passed = now_ms.saturating_sub(last_ms);
        state.elapsed_ms = state.elapsed_ms.saturating_add(passed);
        state.last_ms = Some(now_ms);
    }
}

/// Runs from now on. The time before this is never counted.
pub const fn start(state: &mut State, now_ms: u64) {
    state.last_ms = Some(now_ms);
}

pub const fn stop(state: &mut State) {
    state.last_ms = None;
}
